<?php

namespace App\Services;

use App\Models\Association;
use App\Models\Event;
use App\Models\InventoryInstrument;
use App\Models\Member;
use App\Models\Payout;
use App\Models\PayoutLine;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Validation\ValidationException;

/**
 * Área del músico: sus convocatorias, su asistencia, lo que cobra y su ficha.
 * Todo se limita al miembro del usuario autenticado en la asociación.
 */
class MyBandService
{
    public function __construct(
        private readonly PayoutCalculator $calculator,
        private readonly EventResponseService $responses,
    ) {}

    public function memberFor(Association $association, User $user): Member
    {
        $member = Member::query()
            ->whereHas('associationUser', fn ($q) => $q->where('association_id', $association->id)->where('user_id', $user->id))
            ->with(['associationUser.user', 'instruments'])
            ->first();

        abort_unless($member, 404, __('No eres miembro de esta asociación.'));

        return $member;
    }

    /** Portada: próximo acto, pendientes de responder, asistencia y dinero del año. */
    public function home(Association $association, Member $member): array
    {
        $this->responses->autoConfirmDue($association);
        $upcoming = $this->eventsQuery($member)->where('fecha_hora', '>=', now())->orderBy('fecha_hora')->get();
        $earnings = $this->earnings($association, $member, now()->year);

        return [
            'proximo'               => $upcoming->first() ? $this->eventSummary($upcoming->first()) : null,
            'proximos'              => $upcoming->take(5)->map(fn (Event $e) => $this->eventSummary($e))->values(),
            'sin_responder'         => $upcoming->filter(fn (Event $e) => $e->pivot->estado === Event::ESTADO_PENDIENTE)->count(),
            'asistencia'            => $this->attendance($member, now()->year),
            'dinero'                => $earnings,
            'instrumentos_prestados' => $this->loanedInstruments($association, $member)->count(),
        ];
    }

    /** @return Collection<int, array<string, mixed>> */
    public function events(Member $member, string $scope): Collection
    {
        $this->responses->autoConfirmDue($member->associationUser?->association);
        $query = $this->eventsQuery($member);

        $query = $scope === 'pasados'
            ? $query->where('fecha_hora', '<', now())->orderByDesc('fecha_hora')
            : $query->where('fecha_hora', '>=', now())->orderBy('fecha_hora');

        return $query->limit(200)->get()->map(fn (Event $e) => $this->eventSummary($e));
    }

    /** Detalle de un acto al que está convocado, con quién más va. */
    public function event(Association $association, Member $member, int $eventId): array
    {
        $this->responses->autoConfirmDue($association);
        $event = $this->eventsQuery($member)->where('events.id', $eventId)->firstOrFail();
        $event->load(['members.associationUser.user', 'members.instruments', 'payoutEvent.payout', 'payoutEvent.lines', 'repertoire']);

        $lineup = $event->members
            ->map(function (Member $m) use ($member) {
                $instrument = $m->instruments->firstWhere('pivot.is_primary', true) ?? $m->instruments->first();

                return [
                    'id'          => $m->id,
                    'nombre'      => $m->associationUser?->user?->name ?? '—',
                    'first_name'  => $m->associationUser?->user?->first_name,
                    'last_name'   => $m->associationUser?->user?->last_name,
                    'instrumento' => $instrument?->name,
                    'familia'     => $instrument?->family,
                    'nota'        => $m->pivot->notas,
                    'estado'      => $m->pivot->estado,
                    'conductor'   => (bool) $m->pivot->conductor,
                    'yo'          => $m->id === $member->id,
                ];
            })
            ->values();

        return $this->eventSummary($event) + [
            'descripcion'    => $event->descripcion,
            'repertorio'     => $event->repertorio === Event::REPERTORIO_PERSONALIZADO ? $event->repertorio_personalizado : $event->repertorio,
            'programa'       => $event->repertoire ? ['id' => $event->repertoire->id, 'nombre' => $event->repertoire->nombre] : null,
            'uniforme_texto' => $event->uniforme === Event::UNIFORME_PERSONALIZADO ? $event->uniforme_personalizado : null,
            'tags'           => $event->tags ?? [],
            'musicos'        => $lineup,
            'mi_cobro'       => $event->isStreet() ? $this->myShare($event, $member) : null,
        ];
    }

    /**
     * Responder a la convocatoria: voy / no voy, con un motivo opcional.
     * «No voy» avisa a la dirección (ver EventResponseService).
     */
    public function respond(Association $association, Member $member, int $eventId, string $estado, ?string $motivo): array
    {
        $event = $this->eventsQuery($member)->where('events.id', $eventId)->firstOrFail();

        $this->responses->respond($association, $member, $event, $estado, $motivo);

        return $this->eventSummary($this->eventsQuery($member)->where('events.id', $eventId)->firstOrFail());
    }

    /** Pagas en las que cobra el músico, y lo que tiene pendiente de liquidar. */
    public function payouts(Association $association, Member $member): array
    {
        $lines = PayoutLine::query()
            ->where('member_id', $member->id)
            ->whereHas('payout', fn ($q) => $q->where('association_id', $association->id))
            ->with(['payout.memberPayments', 'payoutEvent'])
            ->get()
            ->groupBy('payout_id');

        $payouts = $lines->map(function (Collection $myLines) use ($member) {
            /** @var Payout $payout */
            $payout = $myLines->first()->payout;
            $payment = $payout->memberPayments->firstWhere('member_id', $member->id);

            return [
                'id'          => $payout->id,
                'nombre'      => $payout->nombre,
                'estado'      => $payout->estado,
                'provisional' => $payout->isDraft(),
                'recibido'    => $payment !== null,
                'recibido_at' => $payment?->pagado_at?->toIso8601String(),
                'pagada_at'   => $payout->pagada_at?->toIso8601String(),
                'created_at'  => $payout->created_at->toIso8601String(),
                'num_actos'   => $myLines->where('participa', true)->count(),
                'total'       => round((float) $myLines->sum('total'), 2),
                'actos'       => $myLines
                    ->sortBy(fn (PayoutLine $l) => $l->payoutEvent->evento_fecha)
                    ->map(fn (PayoutLine $l) => [
                        'evento'     => $l->payoutEvent->evento_nombre,
                        'fecha_hora' => $l->payoutEvent->evento_fecha->toIso8601String(),
                        'importe'    => (float) $l->payoutEvent->importe,
                        'banda'      => (float) $l->payoutEvent->porcentaje_banda,
                        'cuota'      => (float) $l->payoutEvent->cuota,
                        'porcentaje' => $l->porcentaje,
                        'participa'  => $l->participa,
                        'reparto'    => (float) $l->reparto,
                        'coche'      => (float) $l->coche,
                        'total'      => (float) $l->total,
                    ])->values(),
            ];
        })->sortByDesc('created_at')->values();

        $pending = $this->unsettledActs($association, $member);

        return [
            'pagas'               => $payouts,
            'pendiente_liquidar'  => $pending,
            'totales'             => [
                'recibido'           => round($payouts->where('recibido', true)->sum('total'), 2),
                'por_recibir'        => round($payouts->where('recibido', false)->sum('total'), 2),
                'estimado_sin_paga'  => round(collect($pending)->sum('estimado'), 2),
            ],
            'porcentaje_cobro'    => $member->payment_percentage ?? 100,
        ];
    }

    /** Ficha del músico con los instrumentos de la banda que tiene prestados. */
    public function profile(Association $association, Member $member): array
    {
        return [
            'prestados'  => $this->loanedInstruments($association, $member)->map(fn (InventoryInstrument $i) => [
                'id'          => $i->id,
                'nombre'      => $i->name,
                'tipo'        => $i->instrumentType?->name,
                'marca'       => $i->brand,
                'numero'      => $i->number,
                'serie'       => $i->serial_number,
                'descripcion' => $i->description,
            ])->values(),
            'asistencia' => $this->attendance($member, null),
        ];
    }

    // ─── Cálculos ────────────────────────────────────────────────────────────

    /** Asistencia a actos pasados en los que se pasó lista (del año, o histórica). */
    private function attendance(Member $member, ?int $year): array
    {
        $past = $this->eventsQuery($member)
            ->where('fecha_hora', '<', now())
            ->when($year, fn ($q) => $q->whereBetween('fecha_hora', [Carbon::create($year)->startOfYear(), Carbon::create($year)->endOfYear()]))
            ->get();

        $recorded = $past->filter(fn (Event $e) => $e->pivot->asistio !== null);
        $attended = $recorded->filter(fn (Event $e) => (bool) $e->pivot->asistio)->count();

        return [
            'convocatorias' => $past->count(),
            'con_lista'     => $recorded->count(),
            'asistidos'     => $attended,
            'faltas'        => $recorded->count() - $attended,
            'porcentaje'    => $recorded->isNotEmpty() ? (int) round($attended / $recorded->count() * 100) : null,
            'por_tipo'      => $recorded
                ->groupBy('tipo')
                ->map(fn ($group, $tipo) => ['tipo' => $tipo, 'asistidos' => $group->filter(fn ($e) => (bool) $e->pivot->asistio)->count(), 'total' => $group->count()])
                ->values(),
        ];
    }

    /** Dinero del año: recibido, por recibir en pagas y estimado aún sin paga. */
    private function earnings(Association $association, Member $member, int $year): array
    {
        $data = $this->payouts($association, $member);
        $inYear = fn (array $p) => Carbon::parse($p['created_at'])->year === $year;
        $payouts = $data['pagas']->filter($inYear);

        return [
            'year'              => $year,
            'recibido'          => round($payouts->where('recibido', true)->sum('total'), 2),
            'por_recibir'       => round($payouts->where('recibido', false)->sum('total'), 2),
            'estimado_sin_paga' => $data['totales']['estimado_sin_paga'],
        ];
    }

    /**
     * Actos de calle ya celebrados en los que participó y que aún no están en
     * ninguna paga, con lo que le tocaría según el reparto actual.
     *
     * @return list<array<string, mixed>>
     */
    private function unsettledActs(Association $association, Member $member): array
    {
        return $this->eventsQuery($member)
            ->where('tipo', Event::TIPO_CALLE)
            ->where('fecha_hora', '<', now())
            ->whereDoesntHave('payoutEvent')
            ->orderByDesc('fecha_hora')
            ->get()
            ->map(function (Event $event) use ($member) {
                $share = $this->myShare($event, $member);

                return $share && $share['total'] > 0 ? [
                    'id'         => $event->id,
                    'nombre'     => $event->nombre,
                    'fecha_hora' => $event->fecha_hora->toIso8601String(),
                    'cobrado'    => (bool) $event->pagado,
                    'estimado'   => $share['total'],
                ] : null;
            })
            ->filter()
            ->values()
            ->all();
    }

    /** Lo que le toca al músico en un acto: de la paga si ya está, o estimado. */
    private function myShare(Event $event, Member $member): ?array
    {
        $event->loadMissing('payoutEvent.lines', 'payoutEvent.payout');

        if ($event->payoutEvent) {
            $line = $event->payoutEvent->lines->firstWhere('member_id', $member->id);

            return [
                'origen' => 'paga',
                'paga'   => ['id' => $event->payoutEvent->payout_id, 'nombre' => $event->payoutEvent->payout?->nombre],
                'cuota'  => (float) $event->payoutEvent->cuota,
                'total'  => $line ? (float) $line->total : 0.0,
                'coche'  => $line ? (float) $line->coche : 0.0,
            ];
        }

        if (! $event->importe_cobrado) {
            return null;
        }

        $calc = $this->calculator->forEvent($event->loadMissing('members.associationUser.user'));
        $line = collect($calc['lineas'])->firstWhere('member_id', $member->id);

        return [
            'origen' => 'estimado',
            'paga'   => null,
            'cuota'  => $calc['cuota'],
            'total'  => $line['total'] ?? 0.0,
            'coche'  => $line['coche'] ?? 0.0,
        ];
    }

    /** Eventos en los que está convocado el músico, con su respuesta en `pivot`. */
    private function eventsQuery(Member $member)
    {
        return $member->events()->withCount([
            'members as confirmados' => fn ($q) => $q->where('event_member.estado', Event::ESTADO_CONFIRMADO),
            'members as convocados',
        ]);
    }

    private function eventSummary(Event $event): array
    {
        return [
            'id'                 => $event->id,
            'nombre'             => $event->nombre,
            'fecha_hora'         => $event->fecha_hora->toIso8601String(),
            'lugar'              => $event->lugar,
            'tipo'               => $event->tipo,
            'tipo_personalizado' => $event->tipo_personalizado,
            'transporte'         => $event->transporte,
            'uniforme'           => $event->uniforme,
            'uniforme_texto'     => $event->uniforme === Event::UNIFORME_PERSONALIZADO ? $event->uniforme_personalizado : null,
            'mi_estado'          => $event->pivot->estado,
            // Indicación de la dirección al convocar (instrumento del acto, refuerzo…).
            'indicacion'         => $event->pivot->notas,
            // Motivo que da el músico al responder (sobre todo si no puede ir).
            'mi_motivo'          => $event->pivot->motivo,
            'respondido_at'      => $event->pivot->respondido_at ? Carbon::parse($event->pivot->respondido_at)->toIso8601String() : null,
            'auto_confirmado'    => (bool) $event->pivot->auto_confirmado,
            // Hasta cuándo puede responder antes de quedar confirmado automáticamente.
            'autoconfirma_at'    => $event->fecha_hora->copy()->subHours(EventResponseService::AUTO_CONFIRM_HOURS)->toIso8601String(),
            'asisti'             => $event->pivot->asistio === null ? null : (bool) $event->pivot->asistio,
            'conductor'          => (bool) $event->pivot->conductor,
            'confirmados'        => $event->confirmados ?? null,
            'convocados'         => $event->convocados ?? null,
            'pasado'             => $event->fecha_hora->isPast(),
        ];
    }

    /** @return Collection<int, InventoryInstrument> */
    private function loanedInstruments(Association $association, Member $member): Collection
    {
        return InventoryInstrument::query()
            ->where('association_id', $association->id)
            ->where('assigned_member_id', $member->id)
            ->with('instrumentType')
            ->get();
    }
}
