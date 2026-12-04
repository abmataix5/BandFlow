<?php

namespace App\Services;

use App\Models\Association;
use App\Models\Event;
use App\Models\Member;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Convocatoria inteligente: dada la plantilla de un acto (cuántos músicos de
 * cada instrumento o familia), propone a quién convocar según el criterio:
 *
 *  - equilibrado: nivel, asistencia y reparto de actos a partes iguales.
 *  - nivel: primero los de más nivel.
 *  - reparto: primero quien ha ido a menos actos de calle (los pagados).
 *
 * Solo propone; no guarda la convocatoria.
 */
class ConvocationPlanner
{
    public const CRITERIA = ['equilibrado', 'nivel', 'reparto'];

    public const FAMILIES = ['percusion', 'viento_metal', 'viento_madera', 'cuerda', 'teclado'];

    private const LEVEL_RANK = [Member::LEVEL_PROFESIONAL => 3, Member::LEVEL_AMATEUR_PLUS => 2, Member::LEVEL_AMATEUR => 1];

    /** Asistencia que se supone a quien aún no tiene historial. */
    private const DEFAULT_ATTENDANCE = 0.75;

    /**
     * @param  list<array{instrumento: string, cantidad: int}>  $template
     * @return array{criterio: string, plazas: list<array<string, mixed>>, pedidos: int, cubiertos: int}
     */
    public function propose(Association $association, array $template, string $criterion = 'equilibrado', ?Event $event = null, ?Carbon $date = null): array
    {
        $criterion = in_array($criterion, self::CRITERIA, true) ? $criterion : 'equilibrado';
        $date ??= $event?->fecha_hora ?? now();

        $members = $association->members()->with(['associationUser.user', 'instruments'])->get();
        $stats = $this->stats($association, $date);
        $maxActs = max(1, (int) $stats->max('actos_calle'));
        $busy = $this->busyMembers($association, $date, $event);

        // Quien ya está convocado (y no ha dicho que no) ocupa su plaza primero.
        $current = $event
            ? $event->members()->wherePivot('estado', '!=', Event::ESTADO_RECHAZADO)->pluck('members.id')->flip()
            : collect();
        $declined = $event
            ? $event->members()->wherePivot('estado', Event::ESTADO_RECHAZADO)->pluck('members.id')->flip()
            : collect();

        $candidates = $members
            ->reject(fn (Member $m) => $declined->has($m->id))
            ->filter(fn (Member $m) => $current->has($m->id) || ($this->isAvailable($m, $date) && ! $busy->has($m->id)))
            ->map(fn (Member $m) => $this->candidate($m, $stats->get($m->id), $maxActs, $criterion, $current->has($m->id)));

        $slots = collect($template)
            ->map(fn ($row) => ['instrumento' => trim((string) $row['instrumento']), 'cantidad' => (int) $row['cantidad']])
            ->filter(fn ($row) => $row['instrumento'] !== '' && $row['cantidad'] > 0)
            ->values()
            ->map(fn ($row, $i) => $row + ['index' => $i, 'matches' => $candidates->filter(fn ($c) => $this->matchLevel($c['member'], $row['instrumento']) > 0)]);

        // Primero las plazas con menos candidatos por puesto, para no "robarles" músicos.
        $order = $slots->sortBy(fn ($slot) => $slot['matches']->count() / $slot['cantidad']);

        $used = [];
        $result = [];

        foreach ($order as $slot) {
            $picked = $slot['matches']
                ->reject(fn ($c) => isset($used[$c['member']->id]))
                ->sortBy([
                    fn ($a, $b) => $b['convocado'] <=> $a['convocado'],
                    fn ($a, $b) => $this->matchLevel($b['member'], $slot['instrumento']) <=> $this->matchLevel($a['member'], $slot['instrumento']),
                    fn ($a, $b) => $b['puntuacion'] <=> $a['puntuacion'],
                ])
                ->take($slot['cantidad'])
                ->values();

            foreach ($picked as $c) {
                $used[$c['member']->id] = true;
            }

            $result[$slot['index']] = [
                'instrumento'   => $slot['instrumento'],
                'cantidad'      => $slot['cantidad'],
                'faltan'        => $slot['cantidad'] - $picked->count(),
                'candidatos'    => $slot['matches']->count(),
                'seleccionados' => $picked->map(fn ($c) => $this->present($c))->all(),
            ];
        }

        ksort($result);

        return [
            'criterio'  => $criterion,
            'plazas'    => array_values($result),
            'pedidos'   => $slots->sum('cantidad'),
            'cubiertos' => collect($result)->sum(fn ($r) => count($r['seleccionados'])),
        ];
    }

    /**
     * Historial de los últimos 12 meses antes de la fecha del acto.
     *
     * @return Collection<int, object{actos_calle: int, asistidos: int, pasados: int}>
     */
    private function stats(Association $association, Carbon $date): Collection
    {
        $to = $date->copy()->min(now());

        return DB::table('event_member')
            ->join('events', 'events.id', '=', 'event_member.event_id')
            ->where('events.association_id', $association->id)
            ->whereBetween('events.fecha_hora', [$to->copy()->subYear(), $to])
            ->groupBy('event_member.member_id')
            ->selectRaw('event_member.member_id')
            ->selectRaw('SUM(CASE WHEN events.tipo = ? AND event_member.asistio = 1 THEN 1 ELSE 0 END) as actos_calle', [Event::TIPO_CALLE])
            ->selectRaw('SUM(CASE WHEN event_member.asistio = 1 THEN 1 ELSE 0 END) as asistidos')
            ->selectRaw('SUM(CASE WHEN event_member.asistio IS NOT NULL THEN 1 ELSE 0 END) as pasados')
            ->get()
            ->keyBy('member_id');
    }

    /** Músicos ya convocados (y que no han dicho que no) a otro acto el mismo día. */
    private function busyMembers(Association $association, Carbon $date, ?Event $event): Collection
    {
        return DB::table('event_member')
            ->join('events', 'events.id', '=', 'event_member.event_id')
            ->where('events.association_id', $association->id)
            ->whereBetween('events.fecha_hora', [$date->copy()->startOfDay(), $date->copy()->endOfDay()])
            ->when($event, fn ($q) => $q->where('events.id', '!=', $event->id))
            ->where('event_member.estado', '!=', Event::ESTADO_RECHAZADO)
            ->pluck('event_member.member_id')
            ->flip();
    }

    private function isAvailable(Member $member, Carbon $date): bool
    {
        return match ($member->status) {
            Member::STATUS_ACTIVE   => true,
            Member::STATUS_ON_LEAVE => $member->leave_until !== null && $member->leave_until->lt($date->copy()->startOfDay()),
            default                 => false,
        };
    }

    private function candidate(Member $member, ?object $stats, int $maxActs, string $criterion, bool $convened): array
    {
        $level = self::LEVEL_RANK[$member->level] ?? 0;
        $acts = (int) ($stats->actos_calle ?? 0);
        $past = (int) ($stats->pasados ?? 0);
        $attendance = $past > 0 ? (int) $stats->asistidos / $past : null;
        $fairness = 1 - $acts / $maxActs;
        $att = $attendance ?? self::DEFAULT_ATTENDANCE;

        $score = match ($criterion) {
            'nivel'   => $level * 10 + $att * 3 + $fairness,
            'reparto' => $fairness * 10 + $level + $att,
            default   => $level / 3 * 4 + $att * 3 + $fairness * 3,
        };

        return [
            'member'     => $member,
            'convocado'  => $convened,
            'puntuacion' => round($score, 3),
            'actos'      => $acts,
            'asistencia' => $attendance,
        ];
    }

    private function present(array $c): array
    {
        $member = $c['member'];
        $primary = $member->instruments->firstWhere('pivot.is_primary', true) ?? $member->instruments->first();

        return [
            'id'             => $member->id,
            'nombre'         => $member->associationUser?->user?->name ?: 'Sin nombre',
            'instrumento'    => $primary?->name,
            'nivel'          => $member->level,
            'actos_calle'    => $c['actos'],
            'asistencia_pct' => $c['asistencia'] === null ? null : (int) round($c['asistencia'] * 100),
            'ya_convocado'   => $c['convocado'],
        ];
    }

    /**
     * 2 = su instrumento principal encaja; 1 = encaja otro de sus instrumentos; 0 = no.
     * Encaja por nombre ("Trompeta", "trombón") o por familia ("percusión").
     */
    private function matchLevel(Member $member, string $wanted): int
    {
        $needle = $this->normalize($wanted);
        $family = str_replace(' ', '_', $needle);
        $best = 0;

        foreach ($member->instruments as $instrument) {
            $matches = $this->nameMatches($this->normalize($instrument->name), $needle)
                || ($instrument->family && in_array($family, self::FAMILIES, true) && $instrument->family === $family)
                || ($instrument->family && str_starts_with($instrument->family, $family) && strlen($family) >= 5);

            if ($matches) {
                $best = max($best, $instrument->pivot->is_primary ? 2 : 1);
            }
        }

        return $best;
    }

    /**
     * Cada palabra buscada es el comienzo de alguna palabra del instrumento,
     * admitiendo plurales: "saxo alto" → "Saxofón alto", "trombones" → "Trombón tenor".
     */
    private function nameMatches(string $name, string $needle): bool
    {
        $nameWords = preg_split('/[\s\-\/]+/', $name);

        foreach (preg_split('/\s+/', $needle) as $word) {
            $variants = array_unique(array_filter([
                $word,
                str_ends_with($word, 'es') ? substr($word, 0, -2) : null,
                str_ends_with($word, 's') ? substr($word, 0, -1) : null,
            ], fn ($v) => $v !== null && strlen($v) >= 3));

            $found = collect($nameWords)->contains(fn ($nw) => collect($variants)->contains(fn ($v) => str_starts_with($nw, $v)));

            if (! $found) {
                return false;
            }
        }

        return true;
    }

    private function normalize(string $text): string
    {
        return trim(Str::lower(Str::ascii($text)));
    }
}
