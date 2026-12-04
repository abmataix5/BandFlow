<?php

namespace App\Services;

use App\Models\Association;
use App\Models\Event;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Support\Arr;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class EventService
{
    public const PER_PAGE_OPTIONS = [15, 50, 100, 200, 500];

    private const DETAIL_FIELDS = [
        'nombre', 'fecha_hora', 'lugar', 'tipo', 'tipo_personalizado', 'numero_musicos',
        'transporte', 'uniforme', 'uniforme_personalizado', 'repertorio',
        'repertorio_personalizado', 'repertoire_id', 'descripcion', 'tags',
    ];

    private const PAYMENT_FIELDS = [
        'importe_cobrado', 'coste_transporte', 'num_coches', 'precio_coche', 'porcentaje_banda', 'forma_pago',
        'forma_pago_personalizado', 'pagado', 'cobrado_por_id', 'nota_cobro',
    ];

    private const RELATIONS = ['members.associationUser.user', 'members.instruments', 'cobradoPor.associationUser.user', 'payoutEvent.payout', 'repertoire'];

    public function list(Association $association, array $params = []): LengthAwarePaginator
    {
        app(EventResponseService::class)->autoConfirmDue($association);

        $perPage = (int) ($params['per_page'] ?? 15);
        $perPage = in_array($perPage, self::PER_PAGE_OPTIONS, true) ? $perPage : 15;

        $query = $association->events()
            ->with(self::RELATIONS)
            ->orderBy('fecha_hora', ($params['sort'] ?? 'asc') === 'desc' ? 'desc' : 'asc');

        // Activos/pasados se calculan con la hora del servidor, no la del cliente.
        match ($params['filter'] ?? null) {
            'activos' => $query->where('fecha_hora', '>=', now()),
            'pasados' => $query->where('fecha_hora', '<', now()),
            default   => $query
                ->when($params['from'] ?? null, fn ($q, $from) => $q->where('fecha_hora', '>=', Carbon::parse($from)))
                ->when($params['to'] ?? null, fn ($q, $to) => $q->where('fecha_hora', '<=', Carbon::parse($to))),
        };

        $types = $this->normalizeTypes($params['tipos'] ?? $params['tipo'] ?? null);

        if ($types !== []) {
            $query->whereIn('tipo', $types);
        }

        return $query->paginate($perPage);
    }

    public function find(Association $association, int $eventId): Event
    {
        app(EventResponseService::class)->autoConfirmDue($association);

        return $association->events()->with(self::RELATIONS)->findOrFail($eventId);
    }

    public function create(Association $association, array $data): Event
    {
        $data = $this->withOwnRepertoire($association, $data);

        return DB::transaction(function () use ($association, $data) {
            $event = $association->events()->create(Arr::only($data, self::DETAIL_FIELDS));

            if (! empty($data['members'])) {
                $this->syncMembers($event, $data['members'], $association);
            }

            return $event->load(self::RELATIONS);
        });
    }

    public function update(Event $event, array $data, Association $association): Event
    {
        $data = $this->withOwnRepertoire($association, $data);

        return DB::transaction(function () use ($event, $data, $association) {
            $attributes = Arr::only($data, [...self::DETAIL_FIELDS, ...self::PAYMENT_FIELDS]);

            if (array_key_exists('pagado', $attributes)) {
                $attributes['pagado'] = (bool) $attributes['pagado'];
            }

            // En coche, el coste de transporte es coches × precio por coche.
            $transport = $attributes['transporte'] ?? $event->transporte;
            $carPrice = array_key_exists('precio_coche', $attributes) ? $attributes['precio_coche'] : $event->precio_coche;
            if ($transport === Event::TRANSPORTE_COCHE && $carPrice !== null) {
                $cars = array_key_exists('num_coches', $attributes) ? $attributes['num_coches'] : $event->num_coches;
                $attributes['coste_transporte'] = round((int) $cars * (float) $carPrice, 2);
            }

            $event->update($attributes);

            if (array_key_exists('members', $data)) {
                $this->syncMembers($event, $data['members'] ?? [], $association);
            }

            if (array_key_exists('conductores', $data)) {
                $this->syncDrivers($event, $data['conductores'] ?? []);
            }

            return $event->fresh(self::RELATIONS);
        });
    }

    public function delete(Event $event): void
    {
        $event->delete();
    }

    /** Un repertorio de otra asociación no se puede vincular: se deja vacío. */
    private function withOwnRepertoire(Association $association, array $data): array
    {
        if (! empty($data['repertoire_id']) && ! $association->repertoires()->whereKey($data['repertoire_id'])->exists()) {
            $data['repertoire_id'] = null;
        }

        return $data;
    }

    /**
     * Sincroniza los músicos convocados conservando la asistencia ya registrada.
     * Los IDs que no pertenecen a la asociación se descartan.
     */
    public function syncMembers(Event $event, array $members, Association $association): void
    {
        $validIds = $association->members()->pluck('members.id')->flip();
        $current = $event->members()->get()->keyBy('id');

        $sync = [];

        foreach ($members as $member) {
            $memberId = (int) (is_array($member) ? ($member['id'] ?? $member['member_id'] ?? 0) : $member);

            if (! $validIds->has($memberId)) {
                continue;
            }

            $given = is_array($member) ? $member : [];
            $existing = $current->get($memberId);

            // A quien ya estaba convocado se le conserva lo registrado (su respuesta,
            // la nota de la convocatoria, la asistencia y si conduce) salvo que se
            // envíe explícitamente. Así reasignar músicos no borra las respuestas.
            $pivot = [
                'estado' => array_key_exists('estado', $given) && $given['estado'] !== null
                    ? $given['estado']
                    : ($existing?->pivot->estado ?? Event::ESTADO_PENDIENTE),
                'notas'  => array_key_exists('notas', $given) ? $given['notas'] : $existing?->pivot->notas,
            ];

            if ($existing) {
                if ($existing->pivot->asistio !== null) {
                    $pivot['asistio'] = $existing->pivot->asistio;
                }
                $pivot['conductor'] = (bool) $existing->pivot->conductor;
                $pivot['motivo'] = $existing->pivot->motivo;
                $pivot['respondido_at'] = $existing->pivot->respondido_at;
                $pivot['auto_confirmado'] = (bool) $existing->pivot->auto_confirmado;
            }

            $sync[$memberId] = $pivot;
        }

        $event->members()->sync($sync);
    }

    /**
     * Marca quién conduce. Solo pueden conducir músicos convocados al acto.
     *
     * @param  list<int>  $memberIds
     */
    public function syncDrivers(Event $event, array $memberIds): void
    {
        $drivers = array_map('intval', $memberIds);

        foreach ($event->members()->pluck('members.id') as $memberId) {
            $event->members()->updateExistingPivot($memberId, [
                'conductor' => in_array($memberId, $drivers, true),
            ]);
        }
    }

    /**
     * @param  array<int, array{id: int, asistio: bool, notas?: ?string}>  $attendance
     */
    public function updateAttendance(Event $event, array $attendance): Event
    {
        DB::transaction(function () use ($event, $attendance) {
            $convened = $event->members()->pluck('members.id')->flip();

            foreach ($attendance as $entry) {
                $memberId = (int) ($entry['id'] ?? $entry['member_id'] ?? 0);

                if (! $convened->has($memberId) || ! array_key_exists('asistio', $entry)) {
                    continue;
                }

                $pivot = ['asistio' => $entry['asistio'] === null ? null : (bool) $entry['asistio']];

                // Las notas solo se tocan si vienen: así marcar asistencia no borra
                // lo apuntado al convocar (instrumento del acto, refuerzo…).
                if (array_key_exists('notas', $entry)) {
                    $notes = is_string($entry['notas']) ? trim($entry['notas']) : '';
                    $pivot['notas'] = $notes !== '' ? $notes : null;
                }

                $event->members()->updateExistingPivot($memberId, $pivot);
            }
        });

        return $event->fresh(self::RELATIONS);
    }

    /**
     * @return list<string>
     */
    private function normalizeTypes(array|string|null $types): array
    {
        if ($types === null || $types === '' || $types === []) {
            return [];
        }

        $types = is_array($types) ? $types : explode(',', $types);

        return array_values(array_filter(array_map('trim', $types)));
    }
}
