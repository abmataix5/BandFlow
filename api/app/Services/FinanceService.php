<?php

namespace App\Services;

use App\Models\Association;
use App\Models\Event;
use App\Models\FinanceMovement;
use App\Models\Payout;

/**
 * Resumen de tesorería de los actos de calle: lo facturado, lo cobrado, lo
 * pendiente y cómo se reparte entre la banda y los músicos.
 */
class FinanceService
{
    public const ESTADO_COBRADO = 'cobrado';

    public const ESTADO_PENDIENTE = 'pendiente';

    public const ESTADO_SIN_IMPORTE = 'sin_importe';

    public const ESTADO_PROXIMO = 'proximo';

    public function __construct(private readonly PayoutCalculator $calculator) {}

    /** @return array<string, mixed> */
    public function summary(Association $association, ?int $year = null): array
    {
        $allStreetEvents = $association->events()->where('tipo', Event::TIPO_CALLE);

        // Años con actos de calle (calculado en PHP para no depender del motor SQL).
        $years = (clone $allStreetEvents)->pluck('fecha_hora')
            ->map(fn ($date) => (int) $date->format('Y'))
            ->unique()
            ->sortDesc()
            ->values();

        $events = $allStreetEvents
            ->when($year, fn ($q) => $q
                ->where('fecha_hora', '>=', "{$year}-01-01 00:00:00")
                ->where('fecha_hora', '<=', "{$year}-12-31 23:59:59"))
            ->with(['members.associationUser.user', 'cobradoPor.associationUser.user', 'payoutEvent.payout.memberPayments', 'payoutEvent.lines'])
            ->orderByDesc('fecha_hora')
            ->get();

        $rows = $events->map(function (Event $event) {
            $calc = $this->calculator->forEvent($event);
            $payout = $event->payoutEvent?->payout;

            return [
                'id'              => $event->id,
                'nombre'          => $event->nombre,
                'fecha_hora'      => $event->fecha_hora->toIso8601String(),
                'lugar'           => $event->lugar,
                'estado'          => $this->status($event, $calc['importe']),
                'importe'         => $calc['importe'],
                'transporte'      => $calc['transporte'],
                'beneficio_banda' => $calc['beneficio_banda'],
                'musicos'         => round($calc['repartido'] + $calc['coches'], 2),
                'participantes'   => $calc['participantes'],
                'forma_pago'      => $event->forma_pago === Event::FORMA_PAGO_PERSONALIZADO
                    ? $event->forma_pago_personalizado
                    : $event->forma_pago,
                'cobrado_por'     => $event->cobradoPor?->associationUser?->user?->name,
                'nota_cobro'      => $event->nota_cobro,
                'avisos'          => $calc['avisos'],
                'musicos_pagado'  => $this->paidToMusicians($event),
                'paga'            => $payout ? [
                    'id'     => $payout->id,
                    'nombre' => $payout->nombre,
                    'estado' => $payout->estado,
                ] : null,
            ];
        });

        $sum = fn (string $key, ?callable $filter = null) => round(
            ($filter ? $rows->filter($filter) : $rows)->sum($key),
            2,
        );

        $months = $rows
            ->groupBy(fn (array $row) => substr($row['fecha_hora'], 0, 7))
            ->map(fn ($group, $month) => [
                'mes'             => $month,
                'actos'           => $group->count(),
                'facturado'       => round($group->sum('importe'), 2),
                'cobrado'         => round($group->where('estado', self::ESTADO_COBRADO)->sum('importe'), 2),
                'pendiente'       => round($group->where('estado', self::ESTADO_PENDIENTE)->sum('importe'), 2),
                'beneficio_banda' => round($group->sum('beneficio_banda'), 2),
                'musicos'         => round($group->sum('musicos'), 2),
            ])
            ->sortKeys()
            ->values();

        return [
            'year'    => $year,
            'years'   => $years,
            'totales' => [
                'actos'                => $rows->count(),
                'facturado'            => $sum('importe'),
                'cobrado'              => $sum('importe', fn ($r) => $r['estado'] === self::ESTADO_COBRADO),
                'pendiente'            => $sum('importe', fn ($r) => $r['estado'] === self::ESTADO_PENDIENTE),
                'actos_pendientes'     => $rows->where('estado', self::ESTADO_PENDIENTE)->count(),
                'actos_sin_importe'    => $rows->where('estado', self::ESTADO_SIN_IMPORTE)->count(),
                'actos_proximos'       => $rows->where('estado', self::ESTADO_PROXIMO)->count(),
                'transporte'           => $sum('transporte'),
                'beneficio_banda'      => $sum('beneficio_banda'),
                'musicos'              => $sum('musicos'),
                'musicos_pagado'       => $sum('musicos_pagado'),
                'musicos_pendiente'    => round($sum('musicos') - $sum('musicos_pagado'), 2),
                'actos_sin_paga'       => $rows->filter(fn ($r) => $r['paga'] === null && $r['importe'] > 0)->count(),
            ],
            'meses'   => $months,
            'actos'   => $rows->values(),
        ];
    }

    /**
     * Balance del año: beneficio de los actos cobrados + otros ingresos − gastos,
     * con lo que queda pendiente de cobrar y de pagar.
     *
     * @return array<string, mixed>
     */
    public function overview(Association $association, ?int $year = null): array
    {
        $acts = $this->summary($association, $year);

        $movements = $association->financeMovements()
            ->with('creator')
            ->when($year, fn ($q) => $q->whereBetween('fecha', ["{$year}-01-01", "{$year}-12-31"]))
            ->orderByDesc('fecha')
            ->orderByDesc('id')
            ->get();

        $income = $movements->where('tipo', FinanceMovement::TIPO_INGRESO);
        $expenses = $movements->where('tipo', FinanceMovement::TIPO_GASTO);
        $byCategory = fn ($group) => $group
            ->groupBy('categoria')
            ->map(fn ($items, $category) => ['categoria' => $category, 'importe' => round((float) $items->sum('importe'), 2), 'movimientos' => $items->count()])
            ->sortByDesc('importe')
            ->values();

        $collectedActs = collect($acts['actos'])->where('estado', self::ESTADO_COBRADO);
        $actsProfit = round($collectedActs->sum('beneficio_banda'), 2);
        $otherIncome = round((float) $income->sum('importe'), 2);
        $totalExpenses = round((float) $expenses->sum('importe'), 2);

        // Por mes: beneficio de actos cobrados (por fecha del acto) y movimientos (por su fecha).
        $months = collect();
        $add = function (string $month, string $key, float $amount) use ($months) {
            $row = $months->get($month, ['mes' => $month, 'actos' => 0.0, 'ingresos' => 0.0, 'gastos' => 0.0]);
            $row[$key] += $amount;
            $months->put($month, $row);
        };
        foreach ($collectedActs as $act) {
            $add(substr($act['fecha_hora'], 0, 7), 'actos', $act['beneficio_banda']);
        }
        foreach ($movements as $movement) {
            $add($movement->fecha->format('Y-m'), $movement->tipo === FinanceMovement::TIPO_INGRESO ? 'ingresos' : 'gastos', (float) $movement->importe);
        }

        $years = $acts['years']
            ->merge($association->financeMovements()->pluck('fecha')->map(fn ($d) => (int) $d->format('Y')))
            ->unique()
            ->sortDesc()
            ->values();

        $draftPayouts = $association->payouts()->where('estado', 'borrador')->count();

        return [
            'year'      => $year,
            'years'     => $years,
            'resultado' => [
                'beneficio_actos' => $actsProfit,
                'otros_ingresos'  => $otherIncome,
                'gastos'          => $totalExpenses,
                'total'           => round($actsProfit + $otherIncome - $totalExpenses, 2),
            ],
            'pendiente' => [
                'cobro'               => $acts['totales']['pendiente'],
                'actos_por_cobrar'    => $acts['totales']['actos_pendientes'],
                'beneficio_por_cobrar' => round(collect($acts['actos'])->where('estado', self::ESTADO_PENDIENTE)->sum('beneficio_banda'), 2),
                'pagar_musicos'       => $acts['totales']['musicos_pendiente'],
                'actos_sin_paga'      => $acts['totales']['actos_sin_paga'],
                'actos_sin_importe'   => $acts['totales']['actos_sin_importe'],
                'pagas_borrador'      => $draftPayouts,
            ],
            'actos'     => $acts['totales'],
            'ingresos_por_categoria' => $byCategory($income),
            'gastos_por_categoria'   => $byCategory($expenses),
            'meses'     => $months
                ->sortKeys()
                ->map(fn ($row) => [
                    'mes'       => $row['mes'],
                    'actos'     => round($row['actos'], 2),
                    'ingresos'  => round($row['ingresos'], 2),
                    'gastos'    => round($row['gastos'], 2),
                    'resultado' => round($row['actos'] + $row['ingresos'] - $row['gastos'], 2),
                ])
                ->values(),
            'ultimos_movimientos' => $movements->take(6)->map->toApi()->values(),
        ];
    }

    /**
     * Lo ya entregado a los músicos por este acto: todo si su paga está
     * pagada; si no, lo de los músicos marcados como pagados en la paga.
     */
    private function paidToMusicians(Event $event): float
    {
        $payoutEvent = $event->payoutEvent;
        if (! $payoutEvent?->payout) {
            return 0.0;
        }

        $lines = $payoutEvent->lines;
        if ($payoutEvent->payout->estado === Payout::ESTADO_PAGADA) {
            return round((float) $lines->sum('total'), 2);
        }

        $paidMembers = $payoutEvent->payout->memberPayments->pluck('member_id')->flip();

        return round((float) $lines->filter(fn ($line) => $paidMembers->has($line->member_id))->sum('total'), 2);
    }

    private function status(Event $event, float $amount): string
    {
        return match (true) {
            $amount > 0 && $event->pagado => self::ESTADO_COBRADO,
            $amount > 0                   => self::ESTADO_PENDIENTE,
            $event->fecha_hora->isFuture() => self::ESTADO_PROXIMO,
            default                       => self::ESTADO_SIN_IMPORTE,
        };
    }
}
