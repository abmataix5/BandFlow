<?php

namespace App\Services;

use App\Models\Association;
use App\Models\Event;
use App\Models\Payout;
use App\Models\PayoutEvent;
use App\Models\PayoutLine;
use App\Models\PayoutMemberPayment;
use App\Models\User;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class PayoutService
{
    public function __construct(private readonly PayoutCalculator $calculator) {}

    /** @return Collection<int, Payout> */
    public function list(Association $association): Collection
    {
        return $association->payouts()
            ->withCount('events')
            ->withSum('lines', 'total')
            ->withSum('events', 'importe')
            ->withSum('events', 'beneficio_banda')
            ->latest()
            ->get();
    }

    /**
     * Actos de calle que se pueden incluir en una paga: los que aún no están
     * en ninguna (o en la que se está editando).
     *
     * @return Collection<int, array<string, mixed>>
     */
    public function availableEvents(Association $association, ?Payout $editing = null): Collection
    {
        return $association->events()
            ->where('tipo', Event::TIPO_CALLE)
            ->where(fn ($q) => $q
                ->whereDoesntHave('payoutEvent')
                ->when($editing, fn ($q) => $q->orWhereHas('payoutEvent', fn ($q) => $q->where('payout_id', $editing->id))))
            ->with('members.associationUser.user')
            ->orderByDesc('fecha_hora')
            ->get()
            ->map(function (Event $event) {
                $calc = $this->calculator->forEvent($event);

                return [
                    'id'              => $event->id,
                    'nombre'          => $event->nombre,
                    'fecha_hora'      => $event->fecha_hora->toIso8601String(),
                    'lugar'           => $event->lugar,
                    'importe'         => $calc['importe'],
                    'cobrado'         => $calc['cobrado'],
                    'participantes'   => $calc['participantes'],
                    'musicos'         => $calc['repartido'] + $calc['coches'],
                    'beneficio_banda' => $calc['beneficio_banda'],
                    'avisos'          => $calc['avisos'],
                ];
            });
    }

    public function create(Association $association, array $data, ?User $user): Payout
    {
        return DB::transaction(function () use ($association, $data, $user) {
            $payout = $association->payouts()->create([
                'nombre'     => $data['nombre'],
                'notas'      => $data['notas'] ?? null,
                'estado'     => Payout::ESTADO_BORRADOR,
                'created_by' => $user?->id,
            ]);

            $this->generate($payout, $data['event_ids']);

            return $payout;
        });
    }

    public function update(Payout $payout, array $data): Payout
    {
        return DB::transaction(function () use ($payout, $data) {
            $payout->update(array_intersect_key($data, array_flip(['nombre', 'notas'])));

            if (array_key_exists('event_ids', $data)) {
                $this->ensureDraft($payout);
                $this->generate($payout, $data['event_ids']);
            }

            return $payout;
        });
    }

    /** Vuelve a calcular con los datos actuales de los actos (asistencia, %, importes). */
    public function recalculate(Payout $payout): Payout
    {
        $this->ensureDraft($payout);

        return DB::transaction(function () use ($payout) {
            $eventIds = $payout->events()->whereNotNull('event_id')->pluck('event_id')->all();
            $this->generate($payout, $eventIds);

            return $payout;
        });
    }

    public function markPaid(Payout $payout): Payout
    {
        $payout->update(['estado' => Payout::ESTADO_PAGADA, 'pagada_at' => now()]);

        return $payout;
    }

    public function reopen(Payout $payout): Payout
    {
        $payout->update(['estado' => Payout::ESTADO_BORRADOR, 'pagada_at' => null]);

        return $payout;
    }

    public function setMemberPaid(Payout $payout, int $memberId, bool $paid): void
    {
        if (! $payout->lines()->where('member_id', $memberId)->exists()) {
            throw ValidationException::withMessages(['member_id' => __('Este músico no cobra nada en esta paga.')]);
        }

        if ($paid) {
            PayoutMemberPayment::firstOrCreate(
                ['payout_id' => $payout->id, 'member_id' => $memberId],
                ['pagado_at' => now()],
            );
        } else {
            $payout->memberPayments()->where('member_id', $memberId)->delete();
        }
    }

    /** Marca (o desmarca) a todos los músicos de la paga como pagados. */
    public function setAllMembersPaid(Payout $payout, bool $paid): void
    {
        if (! $paid) {
            $payout->memberPayments()->delete();

            return;
        }

        $already = $payout->memberPayments()->pluck('member_id')->flip();
        $payout->lines()->whereNotNull('member_id')->distinct()->pluck('member_id')
            ->reject(fn ($memberId) => $already->has($memberId))
            ->each(fn ($memberId) => PayoutMemberPayment::create([
                'payout_id' => $payout->id,
                'member_id' => $memberId,
                'pagado_at' => now(),
            ]));
    }

    public function delete(Payout $payout): void
    {
        $payout->delete();
    }

    /**
     * Informe completo de la paga: resumen por acto y por músico.
     *
     * @return array<string, mixed>
     */
    public function report(Payout $payout): array
    {
        $payout->loadMissing(['events.lines', 'memberPayments', 'creator']);
        $paidAt = $payout->memberPayments->pluck('pagado_at', 'member_id');

        $events = $payout->events->map(fn (PayoutEvent $pe) => [
            'id'               => $pe->id,
            'event_id'         => $pe->event_id,
            'nombre'           => $pe->evento_nombre,
            'fecha_hora'       => $pe->evento_fecha->toIso8601String(),
            'importe'          => (float) $pe->importe,
            'transporte'       => (float) $pe->transporte,
            'transporte_tipo'  => $pe->transporte_tipo,
            'porcentaje_banda' => (float) $pe->porcentaje_banda,
            'banda'            => (float) $pe->banda,
            'bote'             => (float) $pe->bote,
            'participantes'    => $pe->participantes,
            'cuota'            => (float) $pe->cuota,
            'repartido'        => (float) $pe->repartido,
            'sobrante'         => round((float) $pe->bote - (float) $pe->repartido, 2),
            'coches'           => (float) $pe->coches,
            'beneficio_banda'  => (float) $pe->beneficio_banda,
            'cobrado'          => $pe->cobrado,
            'avisos'           => $pe->avisos ?? [],
        ])->values();

        $eventsById = $payout->events->keyBy('id');

        $musicians = $payout->events
            ->flatMap->lines
            ->groupBy(fn (PayoutLine $line) => $line->member_id ?? 'n:'.$line->musico_nombre)
            ->map(function (Collection $lines) use ($eventsById, $paidAt) {
                $first = $lines->first();
                $acts = $lines
                    ->map(function (PayoutLine $line) use ($eventsById) {
                        $pe = $eventsById[$line->payout_event_id];

                        return [
                            'evento'     => $pe->evento_nombre,
                            'fecha_hora' => $pe->evento_fecha->toIso8601String(),
                            'cuota'      => (float) $pe->cuota,
                            'porcentaje' => $line->porcentaje,
                            'participa'  => $line->participa,
                            'reparto'    => (float) $line->reparto,
                            'coche'      => (float) $line->coche,
                            'total'      => (float) $line->total,
                        ];
                    })
                    ->sortBy('fecha_hora')
                    ->values();

                return [
                    'member_id'  => $first->member_id,
                    'nombre'     => $first->musico_nombre,
                    'num_actos'  => $acts->where('participa', true)->count(),
                    'reparto'    => round($acts->sum('reparto'), 2),
                    'coche'      => round($acts->sum('coche'), 2),
                    'total'      => round($acts->sum('total'), 2),
                    'pagado'     => $first->member_id !== null && $paidAt->has($first->member_id),
                    'pagado_at'  => $first->member_id ? $paidAt->get($first->member_id)?->toIso8601String() : null,
                    'actos'      => $acts,
                ];
            })
            ->sortBy('nombre', SORT_NATURAL | SORT_FLAG_CASE)
            ->values();

        $toMusicians = round($musicians->sum('total'), 2);
        $paidToMusicians = round($musicians->where('pagado', true)->sum('total'), 2);

        return [
            'id'            => $payout->id,
            'nombre'        => $payout->nombre,
            'notas'         => $payout->notas,
            'estado'        => $payout->estado,
            'pagada_at'     => $payout->pagada_at?->toIso8601String(),
            'calculada_at'  => $payout->calculada_at?->toIso8601String(),
            'created_at'    => $payout->created_at->toIso8601String(),
            'creada_por'    => $payout->creator?->name,
            'totales'       => [
                'actos'               => $events->count(),
                'musicos'             => $musicians->count(),
                'importe'             => round($events->sum('importe'), 2),
                'transporte'          => round($events->sum('transporte'), 2),
                'banda'               => round($events->sum('banda'), 2),
                'sobrante'            => round($events->sum('sobrante'), 2),
                'beneficio_banda'     => round($events->sum('beneficio_banda'), 2),
                'coches'              => round($events->sum('coches'), 2),
                'a_musicos'           => $toMusicians,
                'pagado_musicos'      => $paidToMusicians,
                'pendiente_musicos'   => round($toMusicians - $paidToMusicians, 2),
                'actos_sin_cobrar'    => $events->where('cobrado', false)->count(),
            ],
            'actos'         => $events,
            'musicos'       => $musicians,
        ];
    }

    /**
     * Calcula y guarda la foto del reparto para los actos indicados.
     * Los actos ya borrados (sin event_id) se conservan tal cual.
     *
     * @param  list<int>  $eventIds
     */
    private function generate(Payout $payout, array $eventIds): void
    {
        $events = $payout->association->events()
            ->where('tipo', Event::TIPO_CALLE)
            ->whereIn('id', $eventIds)
            ->with('members.associationUser.user', 'payoutEvent')
            ->get();

        $taken = $events->filter(fn (Event $e) => $e->payoutEvent && $e->payoutEvent->payout_id !== $payout->id);
        if ($events->count() !== count(array_unique($eventIds)) || $taken->isNotEmpty()) {
            throw ValidationException::withMessages([
                'event_ids' => __('Algún acto no existe, no es de calle o ya está en otra paga.'),
            ]);
        }

        $payout->events()->whereNotNull('event_id')->delete();

        foreach ($events as $event) {
            $calc = $this->calculator->forEvent($event);

            $payoutEvent = $payout->events()->create([
                'event_id'         => $event->id,
                'evento_nombre'    => $event->nombre,
                'evento_fecha'     => $event->fecha_hora,
                'importe'          => $calc['importe'],
                'transporte'       => $calc['transporte'],
                'transporte_tipo'  => $calc['transporte_tipo'],
                'porcentaje_banda' => $calc['porcentaje_banda'],
                'banda'            => $calc['banda'],
                'bote'             => $calc['bote'],
                'participantes'    => $calc['participantes'],
                'cuota'            => $calc['cuota'],
                'repartido'        => $calc['repartido'],
                'coches'           => $calc['coches'],
                'beneficio_banda'  => $calc['beneficio_banda'],
                'cobrado'          => $calc['cobrado'],
                'avisos'           => $calc['avisos'],
            ]);

            foreach ($calc['lineas'] as $line) {
                $payoutEvent->lines()->create([
                    'payout_id'     => $payout->id,
                    'member_id'     => $line['member_id'],
                    'musico_nombre' => $line['nombre'],
                    'porcentaje'    => $line['porcentaje'],
                    'participa'     => $line['participa'],
                    'reparto'       => $line['reparto'],
                    'coche'         => $line['coche'],
                    'total'         => $line['total'],
                ]);
            }
        }

        // Quien ya no cobra nada en la paga deja de figurar como pagado.
        $payout->memberPayments()
            ->whereNotIn('member_id', $payout->lines()->whereNotNull('member_id')->select('member_id'))
            ->delete();

        $payout->update(['calculada_at' => now()]);
    }

    private function ensureDraft(Payout $payout): void
    {
        if (! $payout->isDraft()) {
            throw ValidationException::withMessages([
                'estado' => __('La paga ya está marcada como pagada. Reábrela para cambiarla.'),
            ]);
        }
    }
}
