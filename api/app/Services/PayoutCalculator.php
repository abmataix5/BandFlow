<?php

namespace App\Services;

use App\Models\Event;
use App\Models\Member;
use Illuminate\Support\Collection;

/**
 * Reparto del dinero de un acto de calle.
 *
 *   importe − transporte                = base
 *   base × % banda                      = parte de la banda
 *   base − parte de la banda            = bote de los músicos
 *   bote ÷ nº de participantes          = cuota
 *   cuota × % de cobro del músico       = lo que cobra cada uno
 *   bote − lo repartido                 = sobrante (beneficio extra de la banda)
 *
 * Si el transporte es en coche, el transporte son los coches × precio por coche
 * y ese dinero va íntegro a cada conductor, además de su parte.
 *
 * Todo se calcula en céntimos. Cada músico cobra su parte redondeada hacia
 * abajo, así nunca se reparte más de lo que hay; los céntimos que sobran
 * quedan para la banda.
 */
class PayoutCalculator
{
    public const AVISO_SIN_IMPORTE = 'sin_importe';

    public const AVISO_NO_COBRADO = 'no_cobrado';

    public const AVISO_SIN_LISTA = 'sin_lista';

    public const AVISO_SIN_PARTICIPANTES = 'sin_participantes';

    public const AVISO_COCHES_SIN_CONDUCTOR = 'coches_sin_conductor';

    /**
     * @return array{
     *     importe: float, transporte: float, transporte_tipo: ?string, num_coches: int, precio_coche: float,
     *     base: float, porcentaje_banda: float, banda: float, bote: float, participantes: int, cuota: float,
     *     repartido: float, sobrante: float, coches: float, coches_sin_conductor: float, beneficio_banda: float,
     *     cobrado: bool, avisos: list<string>,
     *     lineas: list<array{member_id: int, nombre: string, porcentaje: int, participa: bool, conductor: bool, reparto: float, coche: float, total: float}>
     * }
     */
    public function forEvent(Event $event): array
    {
        $event->loadMissing('members.associationUser.user');

        $importe = $this->cents($event->importe_cobrado);
        $members = $event->members;

        // ── Transporte ──
        $usesCars = $event->transporte === Event::TRANSPORTE_COCHE && $event->precio_coche !== null;
        $drivers = $usesCars
            ? $members->filter(fn (Member $m) => (bool) $m->pivot->conductor)->values()
            : collect();
        $carPrice = $usesCars ? $this->cents($event->precio_coche) : 0;
        $cars = $usesCars ? max((int) $event->num_coches, $drivers->count()) : 0;

        $transport = match (true) {
            $usesCars => $cars * $carPrice,
            in_array($event->transporte, [Event::TRANSPORTE_BUS, Event::TRANSPORTE_COCHE], true) => $this->cents($event->coste_transporte),
            default => 0,
        };
        $transport = min($transport, $importe);

        // ── Banda y bote ──
        $base = $importe - $transport;
        $bandPercent = (float) ($event->porcentaje_banda ?? 0);
        $band = (int) round($base * $bandPercent / 100);
        $pot = $base - $band;

        // ── Participantes y cuota ──
        [$participants, $rollCallTaken] = $this->participants($members);
        $count = $participants->count();
        $quota = $count > 0 ? $pot / $count : 0;

        $lines = [];
        $distributed = 0;

        foreach ($participants as $member) {
            $percent = $this->paymentPercentage($member);
            $share = (int) floor($quota * $percent / 100);
            $distributed += $share;
            $lines[$member->id] = $this->line($member, $percent, true, $share);
        }

        // ── Coches: íntegros para quien conduce ──
        $carsPaid = 0;
        foreach ($drivers as $driver) {
            $lines[$driver->id] ??= $this->line($driver, $this->paymentPercentage($driver), false, 0);
            $lines[$driver->id]['conductor'] = true;
            $lines[$driver->id]['coche'] = $carPrice;
            $carsPaid += $carPrice;
        }
        $carsUnassigned = max(0, $cars * $carPrice - $carsPaid);

        $surplus = $pot - $distributed;

        $warnings = array_values(array_filter([
            $importe === 0 ? self::AVISO_SIN_IMPORTE : null,
            ! $event->pagado && $importe > 0 ? self::AVISO_NO_COBRADO : null,
            ! $rollCallTaken && $count > 0 ? self::AVISO_SIN_LISTA : null,
            $count === 0 && $pot > 0 ? self::AVISO_SIN_PARTICIPANTES : null,
            $carsUnassigned > 0 ? self::AVISO_COCHES_SIN_CONDUCTOR : null,
        ]));

        $lines = collect($lines)
            ->map(function (array $line) {
                $line['total'] = $line['reparto'] + $line['coche'];

                return $this->toEuros($line, ['reparto', 'coche', 'total']);
            })
            ->sortBy('nombre', SORT_NATURAL | SORT_FLAG_CASE)
            ->values()
            ->all();

        return [
            'importe'              => $this->euros($importe),
            'transporte'           => $this->euros($transport),
            'transporte_tipo'      => $event->transporte,
            'num_coches'           => $cars,
            'precio_coche'         => $this->euros($carPrice),
            'base'                 => $this->euros($base),
            'porcentaje_banda'     => $bandPercent,
            'banda'                => $this->euros($band),
            'bote'                 => $this->euros($pot),
            'participantes'        => $count,
            // Redondeada hacia abajo, como la parte de cada músico: al 100 % cobra justo la cuota.
            'cuota'                => $this->euros((int) floor($quota)),
            'repartido'            => $this->euros($distributed),
            'sobrante'             => $this->euros($surplus),
            'coches'               => $this->euros($carsPaid),
            'coches_sin_conductor' => $this->euros($carsUnassigned),
            'beneficio_banda'      => $this->euros($band + $surplus + $carsUnassigned),
            'cobrado'              => (bool) $event->pagado,
            'avisos'               => $warnings,
            'lineas'               => $lines,
        ];
    }

    /**
     * Cobran los que asistieron. Si aún no se ha pasado lista, los convocados
     * que confirmaron (y el resultado lo avisa).
     *
     * @return array{0: Collection<int, Member>, 1: bool}
     */
    private function participants(Collection $members): array
    {
        $rollCallTaken = $members->contains(fn (Member $m) => $m->pivot->asistio !== null);

        $participants = $rollCallTaken
            ? $members->filter(fn (Member $m) => (bool) $m->pivot->asistio)
            : $members->filter(fn (Member $m) => $m->pivot->estado === Event::ESTADO_CONFIRMADO);

        return [$participants->values(), $rollCallTaken];
    }

    private function line(Member $member, int $percent, bool $participates, int $share): array
    {
        return [
            'member_id'  => $member->id,
            'nombre'     => $member->associationUser?->user?->name ?: '—',
            'porcentaje' => $percent,
            'participa'  => $participates,
            'conductor'  => false,
            'reparto'    => $share,
            'coche'      => 0,
        ];
    }

    private function paymentPercentage(Member $member): int
    {
        return max(0, min(100, (int) ($member->payment_percentage ?? 100)));
    }

    private function cents(mixed $amount): int
    {
        return (int) round(((float) ($amount ?? 0)) * 100);
    }

    private function euros(int $cents): float
    {
        return $cents / 100.0;
    }

    private function toEuros(array $values, array $keys): array
    {
        foreach ($keys as $key) {
            $values[$key] = $this->euros($values[$key]);
        }

        return $values;
    }
}
