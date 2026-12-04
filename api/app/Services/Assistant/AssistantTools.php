<?php

namespace App\Services\Assistant;

use App\Http\Requests\Event\CreateEventRequest;
use App\Models\Association;
use App\Models\Event;
use App\Models\Member;
use App\Models\User;
use App\Services\ConvocationPlanner;
use App\Services\FinanceService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Arr;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Throwable;

/**
 * Herramientas que el modelo puede usar para consultar la asociación.
 *
 * Todas las consultas parten de $association (la del usuario autenticado) y
 * las herramientas se ofrecen según su rol: el modelo nunca ve datos de otra
 * asociación ni puede hacer algo que el usuario no podría hacer en la app.
 * Ninguna herramienta escribe en la base de datos: "preparar_evento" solo
 * devuelve un borrador que el usuario confirma desde la interfaz.
 */
class AssistantTools
{
    private const MAX_EVENTS = 25;

    private const MAX_MEMBERS = 250;

    /** Contacto solo en búsquedas concretas, para no enviar la agenda entera. */
    private const MAX_MEMBERS_WITH_CONTACT = 20;

    /** Orden de los niveles, de mejor a peor. */
    private const LEVEL_RANK = [Member::LEVEL_PROFESIONAL => 3, Member::LEVEL_AMATEUR_PLUS => 2, Member::LEVEL_AMATEUR => 1];

    private const MAX_INVENTORY = 40;

    private const DRAFT_FIELDS = [
        'nombre', 'fecha_hora', 'tipo', 'tipo_personalizado', 'lugar', 'numero_musicos',
        'transporte', 'uniforme', 'uniforme_personalizado', 'repertorio', 'descripcion', 'tags',
    ];

    /** @var list<array<string, mixed>> Borradores de eventos preparados en esta petición. */
    private array $drafts = [];

    /** @var array<string, mixed>|null Pregunta guiada para el usuario (botones o campo). */
    private ?array $question = null;

    public const ASK_TYPES = ['opciones', 'texto', 'numero', 'fecha', 'hora', 'fecha_hora'];

    private readonly bool $canManage;

    private readonly bool $canTreasury;

    public function __construct(
        private readonly Association $association,
        private readonly User $user,
    ) {
        $this->canManage = $association->isManagedBy($user);
        $this->canTreasury = $association->handlesTreasury($user);
    }

    public function canManage(): bool
    {
        return $this->canManage;
    }

    public function canTreasury(): bool
    {
        return $this->canTreasury;
    }

    /** @return list<array<string, mixed>> */
    public function drafts(): array
    {
        return $this->drafts;
    }

    /** @return array<string, mixed>|null */
    public function question(): ?array
    {
        return $this->question;
    }

    /**
     * Lugares más repetidos en los eventos de la asociación (para sugerirlos).
     *
     * @return list<string>
     */
    public function frequentPlaces(int $limit = 6): array
    {
        return $this->association->events()
            ->whereNotNull('lugar')->where('lugar', '!=', '')
            ->selectRaw('lugar, COUNT(*) as veces')
            ->groupBy('lugar')
            ->orderByDesc('veces')
            ->limit($limit)
            ->pluck('lugar')
            ->all();
    }

    /**
     * Definiciones en formato OpenAI "tools", filtradas por el rol del usuario.
     *
     * @return list<array<string, mixed>>
     */
    public function definitions(): array
    {
        $tools = [
            $this->tool('buscar_eventos', 'Busca actos/eventos de la asociación (conciertos, ensayos, pasacalles…). Úsala para preguntas sobre agenda, próximos actos o actos pasados.', [
                'desde' => ['type' => 'string', 'description' => 'Fecha inicial YYYY-MM-DD (opcional)'],
                'hasta' => ['type' => 'string', 'description' => 'Fecha final YYYY-MM-DD (opcional)'],
                'tipo'  => ['type' => 'string', 'enum' => Event::TIPOS, 'description' => 'Tipo de acto (opcional)'],
                'texto' => ['type' => 'string', 'description' => 'Texto a buscar en nombre o lugar (opcional)'],
                'orden' => ['type' => 'string', 'enum' => ['asc', 'desc'], 'description' => 'asc = primero los más antiguos; desc = primero los más recientes'],
            ]),
            $this->tool('detalle_evento', 'Devuelve el detalle de un evento: datos, músicos convocados y sus respuestas o asistencia.', [
                'id' => ['type' => 'integer', 'description' => 'ID del evento (obtenido con buscar_eventos)'],
            ], ['id']),
            $this->tool('buscar_miembros', 'Busca músicos/miembros de la asociación. Devuelve TODOS los que cumplan los filtros con su nivel (profesional > amateur_plus > amateur; "sin asignar" si no lo tiene), antigüedad, instrumentos y estado, más recuentos por estado y por nivel. Úsala para listas por nivel, por instrumento o por antigüedad.', [
                'texto'       => ['type' => 'string', 'description' => 'Nombre o apodo (opcional)'],
                'instrumento' => ['type' => 'string', 'description' => 'Instrumento o familia (opcional): "trompeta", "percusion", "viento_metal", "viento_madera"… Para pedir varios instrumentos, mejor no filtrar y elegir del listado completo.'],
                'estado'      => ['type' => 'string', 'enum' => [Member::STATUS_ACTIVE, Member::STATUS_INACTIVE, Member::STATUS_ON_LEAVE], 'description' => 'active, inactive u on_leave (opcional)'],
                'nivel'       => ['type' => 'string', 'enum' => [...array_keys(self::LEVEL_RANK), 'sin_asignar'], 'description' => 'Filtrar por nivel (opcional)'],
                'orden'       => ['type' => 'string', 'enum' => ['nivel', 'antiguedad', 'nombre'], 'description' => 'nivel = mejores primero; antiguedad = más veteranos primero; nombre = alfabético (por defecto)'],
                'limite'      => ['type' => 'integer', 'description' => 'Máximo de miembros a devolver (opcional, p. ej. 15 para "los 15 mejores")'],
            ]),
            $this->tool('preguntar', 'Muestra al usuario UNA pregunta con botones para elegir o un campo para rellenar (fecha, hora, número, texto). Úsala para guiarle paso a paso. Después de llamarla, no escribas nada más: espera su respuesta.', [
                'pregunta' => ['type' => 'string', 'description' => 'La pregunta, corta y cercana'],
                'tipo'     => ['type' => 'string', 'enum' => self::ASK_TYPES, 'description' => 'opciones = botones; texto/numero/fecha/hora/fecha_hora = campo para rellenar (con opciones como sugerencias rápidas)'],
                'opciones' => ['type' => 'array', 'items' => ['type' => 'string'], 'description' => 'Botones o sugerencias (máx. 8, textos cortos)'],
                'multiple' => ['type' => 'boolean', 'description' => 'true si puede elegir varias opciones'],
            ], ['pregunta', 'tipo']),
            $this->tool('buscar_inventario', 'Busca en el inventario de la asociación: instrumentos de la banda (y a quién están asignados) y otros objetos (uniformes, atriles, material…).', [
                'texto' => ['type' => 'string', 'description' => 'Texto a buscar (opcional)'],
            ]),
        ];

        if ($this->canTreasury) {
            $tools[] = $this->tool('resumen_finanzas', 'Resumen económico de la tesorería: beneficio de actos, ingresos, gastos, pendiente de cobrar y de pagar a músicos, por categorías y meses.', [
                'anio' => ['type' => 'integer', 'description' => 'Año (opcional; sin año = todo el histórico)'],
            ]);
        }

        if ($this->canManage) {
            $tools[] = $this->tool('proponer_musicos', 'Convocatoria inteligente: dada la plantilla (cuántos de cada instrumento o familia) y la fecha, propone qué músicos convocar teniendo en cuenta disponibilidad (bajas, otros actos ese día), nivel, asistencia y reparto de actos. Devuelve los "id" para pasarlos a preparar_evento.musicos.', [
                'plantilla' => ['type' => 'array', 'items' => ['type' => 'object', 'properties' => [
                    'instrumento' => ['type' => 'string', 'description' => 'Instrumento o familia: "Trompeta", "saxo alto", "percusion"…'],
                    'cantidad'    => ['type' => 'integer'],
                ], 'required' => ['instrumento', 'cantidad']]],
                'fecha'    => ['type' => 'string', 'description' => 'Fecha del acto YYYY-MM-DD'],
                'criterio' => ['type' => 'string', 'enum' => ConvocationPlanner::CRITERIA, 'description' => 'equilibrado (por defecto), nivel (los mejores) o reparto (quien ha ido a menos actos)'],
            ], ['plantilla']);
            $tools[] = $this->tool('avisos_pendientes', 'Avisos sin resolver para la dirección, p. ej. músicos que se han dado de baja de un acto.', []);
            $tools[] = $this->tool(
                'preparar_evento',
                'Prepara un BORRADOR de evento nuevo con los datos que da el usuario, y opcionalmente los músicos convocados. No lo guarda: el usuario lo revisará y confirmará en pantalla. Llámala una vez por cada evento que pida crear.',
                [
                    'nombre'                 => ['type' => 'string', 'description' => 'Nombre del acto'],
                    'fecha_hora'             => ['type' => 'string', 'description' => 'Fecha y hora local en formato YYYY-MM-DDTHH:MM'],
                    'tipo'                   => ['type' => 'string', 'enum' => Event::TIPOS, 'description' => 'ensayo, concierto, calle (pasacalle/procesión/desfile) o personalizado'],
                    'tipo_personalizado'     => ['type' => 'string', 'description' => 'Obligatorio si tipo = personalizado'],
                    'lugar'                  => ['type' => 'string'],
                    'numero_musicos'         => ['type' => 'integer', 'description' => 'Músicos necesarios'],
                    'transporte'             => ['type' => 'string', 'enum' => Event::TRANSPORTES],
                    'uniforme'               => ['type' => 'string', 'enum' => Event::UNIFORMES],
                    'uniforme_personalizado' => ['type' => 'string', 'description' => 'Obligatorio si uniforme = personalizado'],
                    'repertorio'             => ['type' => 'string', 'enum' => [Event::REPERTORIO_COMPLETO]],
                    'descripcion'            => ['type' => 'string', 'description' => 'Solo notas que no tengan campo propio (punto de encuentro, horarios…). NUNCA la lista de músicos, el uniforme ni otros datos con campo propio.'],
                    'musicos'                => ['type' => 'array', 'items' => ['type' => 'integer'], 'description' => 'IDs de los miembros a convocar (el "id" que devuelve buscar_miembros). Solo miembros activos.'],
                    'tags'                   => ['type' => 'array', 'items' => ['type' => 'string', 'enum' => array_values(array_diff(Event::tagPresets(), [Event::TAG_PERSONALIZADA]))]],
                ],
                ['nombre', 'fecha_hora', 'tipo'],
            );
        }

        return $tools;
    }

    /**
     * Ejecuta una herramienta. Nunca lanza excepciones: los errores se
     * devuelven al modelo para que pueda corregirse o avisar al usuario.
     *
     * @param  array<string, mixed>  $args
     * @return array<string, mixed>
     */
    public function run(string $name, array $args): array
    {
        $allowed = array_map(fn ($t) => $t['function']['name'], $this->definitions());

        if (! in_array($name, $allowed, true)) {
            return ['error' => "La herramienta '{$name}' no existe o el usuario no tiene permiso para usarla."];
        }

        try {
            return match ($name) {
                'buscar_eventos'    => $this->searchEvents($args),
                'detalle_evento'    => $this->eventDetail($args),
                'buscar_miembros'   => $this->searchMembers($args),
                'buscar_inventario' => $this->searchInventory($args),
                'resumen_finanzas'  => $this->financeSummary($args),
                'avisos_pendientes' => $this->openNotices(),
                'proponer_musicos'  => $this->proposeMusicians($args),
                'preparar_evento'   => $this->prepareEvent($args),
                'preguntar'         => $this->askUser($args),
            };
        } catch (Throwable $e) {
            report($e);

            return ['error' => 'No se ha podido completar la consulta. Revisa los parámetros.'];
        }
    }

    // ─── Herramientas ──────────────────────────────────────────────────────

    private function searchEvents(array $args): array
    {
        $query = $this->association->events()
            ->withCount([
                'members as convocados',
                'members as confirmados' => fn (Builder $q) => $q->where('event_member.estado', Event::ESTADO_CONFIRMADO),
                'members as pendientes'  => fn (Builder $q) => $q->where('event_member.estado', Event::ESTADO_PENDIENTE),
            ])
            ->orderBy('fecha_hora', ($args['orden'] ?? 'asc') === 'desc' ? 'desc' : 'asc');

        if ($from = $this->date($args['desde'] ?? null)) {
            $query->where('fecha_hora', '>=', $from->startOfDay());
        }
        if ($to = $this->date($args['hasta'] ?? null)) {
            $query->where('fecha_hora', '<=', $to->endOfDay());
        }
        if (in_array($args['tipo'] ?? null, Event::TIPOS, true)) {
            $query->where('tipo', $args['tipo']);
        }
        if ($text = $this->text($args['texto'] ?? null)) {
            $query->where(fn ($q) => $q->where('nombre', 'like', "%{$text}%")->orWhere('lugar', 'like', "%{$text}%"));
        }

        $total = (clone $query)->count();
        $events = $query->limit(self::MAX_EVENTS)->get();

        return [
            'total'    => $total,
            'mostrados' => $events->count(),
            'eventos'  => $events->map(fn (Event $e) => array_filter([
                'id'          => $e->id,
                'nombre'      => $e->nombre,
                'fecha'       => $this->when($e->fecha_hora),
                'lugar'       => $e->lugar,
                'tipo'        => $e->tipo === Event::TIPO_PERSONALIZADO ? $e->tipo_personalizado : $e->tipo,
                'musicos_necesarios' => $e->numero_musicos,
                'convocados'  => $e->convocados,
                'confirmados' => $e->confirmados,
                'pendientes_de_responder' => $e->pendientes,
                ...($this->canTreasury ? [
                    'importe_cobrado' => $e->importe_cobrado !== null ? (float) $e->importe_cobrado : null,
                    'cobrado'         => (bool) $e->pagado,
                ] : []),
            ], fn ($v) => $v !== null))->all(),
        ];
    }

    private function eventDetail(array $args): array
    {
        $event = $this->association->events()
            ->with(['members.associationUser.user', 'members.instruments'])
            ->find((int) ($args['id'] ?? 0));

        if (! $event) {
            return ['error' => 'No existe ningún evento con ese ID en esta asociación.'];
        }

        $detail = Arr::only($event->toArray(), [
            'id', 'nombre', 'lugar', 'tipo', 'tipo_personalizado', 'numero_musicos', 'transporte',
            'uniforme', 'uniforme_personalizado', 'repertorio', 'descripcion', 'tags',
        ]);
        $detail['fecha'] = $this->when($event->fecha_hora);

        if ($this->canTreasury) {
            $detail += Arr::only($event->toArray(), ['importe_cobrado', 'coste_transporte', 'porcentaje_banda', 'forma_pago', 'pagado', 'nota_cobro']);
        }

        $detail['musicos'] = $event->members->map(fn (Member $m) => array_filter([
            'nombre'       => $this->memberName($m),
            'instrumentos' => $m->instruments->pluck('name')->implode(', '),
            'respuesta'    => $m->pivot->estado,
            'motivo'       => $m->pivot->motivo,
            'asistio'      => $m->pivot->asistio === null ? null : (bool) $m->pivot->asistio,
            'conduce'      => $m->pivot->conductor ? true : null,
            'notas'        => $m->pivot->notas,
        ], fn ($v) => $v !== null && $v !== ''))->values()->all();

        return array_filter($detail, fn ($v) => $v !== null && $v !== '' && $v !== []);
    }

    private function searchMembers(array $args): array
    {
        $query = $this->association->members()->with(['associationUser.user', 'instruments']);

        if ($text = $this->text($args['texto'] ?? null)) {
            foreach (preg_split('/\s+/', $text) as $word) {
                $query->where(fn ($q) => $q
                    ->where('members.stage_name', 'like', "%{$word}%")
                    ->orWhereHas('associationUser.user', fn ($u) => $u
                        ->where('first_name', 'like', "%{$word}%")
                        ->orWhere('last_name', 'like', "%{$word}%")));
            }
        }
        // Por nombre ("trompeta") o por familia ("percusión", "viento metal").
        if ($instrument = $this->text($args['instrumento'] ?? null)) {
            $family = str_replace(' ', '_', Str::lower(Str::ascii($instrument)));
            $query->whereHas('instruments', fn ($q) => $q
                ->where('name', 'like', "%{$instrument}%")
                ->orWhere('family', 'like', "%{$family}%"));
        }
        if (in_array($args['estado'] ?? null, [Member::STATUS_ACTIVE, Member::STATUS_INACTIVE, Member::STATUS_ON_LEAVE], true)) {
            $query->where('members.status', $args['estado']);
        }

        $level = $args['nivel'] ?? null;
        if ($level === 'sin_asignar') {
            $query->whereNull('members.level');
        } elseif (array_key_exists((string) $level, self::LEVEL_RANK)) {
            $query->where('members.level', $level);
        }

        $members = $query->get();
        $name = fn (Member $m) => mb_strtolower($this->memberName($m));

        $members = match ($args['orden'] ?? 'nombre') {
            'nivel'      => $members->sortBy([
                fn (Member $a, Member $b) => (self::LEVEL_RANK[$b->level] ?? 0) <=> (self::LEVEL_RANK[$a->level] ?? 0),
                fn (Member $a, Member $b) => $name($a) <=> $name($b),
            ]),
            'antiguedad' => $members->sortBy([
                fn (Member $a, Member $b) => ($a->membership_since?->timestamp ?? PHP_INT_MAX) <=> ($b->membership_since?->timestamp ?? PHP_INT_MAX),
                fn (Member $a, Member $b) => $name($a) <=> $name($b),
            ]),
            default      => $members->sortBy($name),
        };

        $limit = isset($args['limite']) && is_numeric($args['limite'])
            ? max(1, min((int) $args['limite'], self::MAX_MEMBERS))
            : self::MAX_MEMBERS;
        $shown = $members->take($limit);
        $withContact = $this->canManage && $shown->count() <= self::MAX_MEMBERS_WITH_CONTACT;

        return [
            'total'      => $members->count(),
            'mostrados'  => $shown->count(),
            'por_estado' => $members->countBy('status')->all(),
            'por_nivel'  => $members->countBy(fn (Member $m) => $m->level ?? 'sin_asignar')->all(),
            'miembros'   => $shown->map(fn (Member $m) => array_filter([
                'id'           => $m->id,
                'nombre'       => $this->memberName($m),
                'nivel'        => $m->level ?? 'sin_asignar',
                'instrumentos' => $m->instruments->map(fn ($i) => $i->family ? "{$i->name} ({$i->family})" : $i->name)->implode(', '),
                'estado'       => $m->status,
                'baja_hasta'   => $m->leave_until?->format('Y-m-d'),
                'socio_desde'  => $m->membership_since?->format('Y-m-d'),
                'rol'          => $m->associationUser?->role,
                ...($withContact ? [
                    'telefono' => $m->associationUser?->user?->phone,
                    'email'    => $m->associationUser?->user?->email,
                ] : []),
            ], fn ($v) => $v !== null && $v !== ''))->values()->all(),
        ];
    }

    private function searchInventory(array $args): array
    {
        $text = $this->text($args['texto'] ?? null);
        $like = fn ($q, array $columns) => $q->where(function ($q) use ($columns, $text) {
            foreach ($columns as $column) {
                $q->orWhere($column, 'like', "%{$text}%");
            }
        });

        $instruments = $this->association->inventoryInstruments()
            ->with(['instrumentType', 'assignedMember.associationUser.user'])
            ->when($text, fn ($q) => $q->where(fn ($q) => $like($q, ['name', 'brand', 'number', 'serial_number', 'description'])
                ->orWhereHas('instrumentType', fn ($t) => $t->where('name', 'like', "%{$text}%"))))
            ->limit(self::MAX_INVENTORY)
            ->get();

        $items = $this->association->inventoryItems()
            ->with('category')
            ->when($text, fn ($q) => $q->where(fn ($q) => $like($q, ['name', 'brand', 'description', 'serial_number'])
                ->orWhereHas('category', fn ($c) => $c->where('name', 'like', "%{$text}%"))))
            ->limit(self::MAX_INVENTORY)
            ->get();

        return [
            'instrumentos' => $instruments->map(fn ($i) => array_filter([
                'nombre'      => $i->name,
                'tipo'        => $i->instrumentType?->name,
                'marca'       => $i->brand,
                'numero'      => $i->number,
                'asignado_a'  => $i->assignedMember ? $this->memberName($i->assignedMember) : $i->assigned_custom_name,
            ]))->values()->all(),
            'objetos' => $items->map(fn ($i) => array_filter([
                'nombre'    => $i->name,
                'categoria' => $i->category?->name,
                'cantidad'  => $i->quantity,
                'marca'     => $i->brand,
            ]))->values()->all(),
        ];
    }

    private function financeSummary(array $args): array
    {
        $year = isset($args['anio']) && is_numeric($args['anio']) ? (int) $args['anio'] : null;
        $overview = app(FinanceService::class)->overview($this->association, $year);

        return [
            'anio'                   => $year ?? 'todo el histórico',
            'moneda'                 => 'EUR',
            'resultado'              => $overview['resultado'],
            'pendiente'              => $overview['pendiente'],
            'ingresos_por_categoria' => $overview['ingresos_por_categoria'],
            'gastos_por_categoria'   => $overview['gastos_por_categoria'],
            'por_mes'                => $overview['meses'],
        ];
    }

    private function proposeMusicians(array $args): array
    {
        $template = collect(is_array($args['plantilla'] ?? null) ? $args['plantilla'] : [])
            ->filter(fn ($row) => is_array($row) && is_string($row['instrumento'] ?? null) && (int) ($row['cantidad'] ?? 0) > 0)
            ->map(fn ($row) => ['instrumento' => mb_substr($row['instrumento'], 0, 60), 'cantidad' => min((int) $row['cantidad'], 150)])
            ->values()->all();

        if ($template === []) {
            return ['error' => 'Indica la plantilla: [{instrumento, cantidad}, …].'];
        }

        $proposal = app(ConvocationPlanner::class)->propose(
            $this->association, $template, (string) ($args['criterio'] ?? 'equilibrado'), date: $this->date($args['fecha'] ?? null),
        );

        return $proposal + ['ids' => collect($proposal['plazas'])->flatMap(fn ($p) => array_column($p['seleccionados'], 'id'))->all()];
    }

    private function openNotices(): array
    {
        $notices = $this->association->notices()->open()
            ->with(['event', 'member.associationUser.user'])
            ->latest()
            ->limit(30)
            ->get();

        return [
            'total'  => $notices->count(),
            'avisos' => $notices->map(fn ($n) => array_filter([
                'fecha'   => $n->created_at?->format('Y-m-d H:i'),
                'musico'  => $n->member ? $this->memberName($n->member) : null,
                'evento'  => $n->event ? "{$n->event->nombre} ({$this->when($n->event->fecha_hora)})" : null,
                'mensaje' => $n->message,
            ]))->values()->all(),
        ];
    }

    private function prepareEvent(array $args): array
    {
        $data = array_filter(Arr::only($args, self::DRAFT_FIELDS), fn ($v) => $v !== null && $v !== '' && $v !== []);

        if (isset($data['fecha_hora'])) {
            try {
                $data['fecha_hora'] = Carbon::parse($data['fecha_hora'], config('app.timezone'))->format('Y-m-d\TH:i:s');
            } catch (Throwable) {
                return ['error' => 'fecha_hora no es una fecha válida. Usa el formato YYYY-MM-DDTHH:MM.'];
            }
        }

        // Mismas reglas que la creación manual de eventos.
        $rules = Arr::only((new CreateEventRequest)->rules(), [...self::DRAFT_FIELDS, 'tags.*']);
        $validator = Validator::make($data, $rules);

        if ($validator->fails()) {
            return [
                'error'   => 'Faltan datos o no son válidos. Pide al usuario lo que falte.',
                'errores' => $validator->errors()->all(),
            ];
        }

        $draft = $validator->validated();

        if (! empty($args['musicos'])) {
            $ids = collect(is_array($args['musicos']) ? $args['musicos'] : [])->map(fn ($id) => (int) $id)->filter()->unique();
            $members = $this->association->members()
                ->with(['associationUser.user', 'instruments'])
                ->whereIn('members.id', $ids)
                ->get()
                ->keyBy('id');

            $unknown = $ids->reject(fn ($id) => $members->has($id))->values();
            if ($unknown->isNotEmpty()) {
                return ['error' => 'Estos IDs no son miembros de la asociación: '.$unknown->implode(', ').'. Usa los "id" de buscar_miembros.'];
            }

            // Se guardan en el formato que acepta la creación de eventos (members[].id);
            // nombre e instrumento son solo para mostrarlos en la tarjeta.
            $draft['members'] = $ids->map(fn ($id) => [
                'id'          => $id,
                'nombre'      => $this->memberName($members[$id]),
                'instrumento' => $this->primaryInstrument($members[$id]),
            ])->values()->all();
            $draft['numero_musicos'] ??= count($draft['members']);
        }

        $this->drafts[] = $draft;

        return [
            'ok'       => true,
            'mensaje'  => 'Borrador preparado (todavía NO guardado). El usuario ya lo ve en pantalla en una tarjeta, con los músicos convocados: dile que lo revise y pulse "Crear evento".',
            'borrador' => $draft,
        ];
    }

    private function askUser(array $args): array
    {
        $question = is_string($args['pregunta'] ?? null) ? trim($args['pregunta']) : '';
        $type = in_array($args['tipo'] ?? null, self::ASK_TYPES, true) ? $args['tipo'] : 'opciones';
        $options = collect(is_array($args['opciones'] ?? null) ? $args['opciones'] : [])
            ->filter(fn ($o) => is_scalar($o) && trim((string) $o) !== '')
            ->map(fn ($o) => mb_substr(trim((string) $o), 0, 80))
            ->unique()->take(8)->values()->all();

        if ($question === '' || ($type === 'opciones' && $options === [])) {
            return ['error' => 'Falta la pregunta o, para tipo "opciones", la lista de opciones.'];
        }

        $this->question = [
            'pregunta' => mb_substr($question, 0, 300),
            'tipo'     => $type,
            'opciones' => $options,
            'multiple' => $type === 'opciones' && ($args['multiple'] ?? false) === true,
        ];

        return ['ok' => true, 'mensaje' => 'Pregunta mostrada. Espera la respuesta del usuario.'];
    }

    // ─── Utilidades ────────────────────────────────────────────────────────

    /**
     * @param  array<string, array<string, mixed>>  $properties
     * @param  list<string>  $required
     */
    private function tool(string $name, string $description, array $properties, array $required = []): array
    {
        return [
            'type'     => 'function',
            'function' => [
                'name'        => $name,
                'description' => $description,
                'parameters'  => [
                    'type'       => 'object',
                    'properties' => (object) $properties,
                    'required'   => $required,
                ],
            ],
        ];
    }

    private function primaryInstrument(Member $member): ?string
    {
        return ($member->instruments->firstWhere('pivot.is_primary', true) ?? $member->instruments->first())?->name;
    }

    private function memberName(Member $member): string
    {
        $name = $member->associationUser?->user?->name ?: 'Sin nombre';

        return $member->stage_name ? "{$name} ({$member->stage_name})" : $name;
    }

    /** Fecha con el día de la semana ya escrito: los modelos pequeños lo calculan mal. */
    private function when(\DateTimeInterface $date): string
    {
        return Carbon::parse($date)->locale('es')->isoFormat('dddd D [de] MMMM [de] YYYY, HH:mm');
    }

    private function text(mixed $value): ?string
    {
        if (! is_string($value)) {
            return null;
        }

        $value = trim(str_replace(['%', '_'], '', $value));

        return $value === '' ? null : mb_substr($value, 0, 100);
    }

    private function date(mixed $value): ?Carbon
    {
        if (! is_string($value) || trim($value) === '') {
            return null;
        }

        try {
            return Carbon::parse($value, config('app.timezone'));
        } catch (Throwable) {
            return null;
        }
    }
}
