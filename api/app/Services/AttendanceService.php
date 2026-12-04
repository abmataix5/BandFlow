<?php

namespace App\Services;

use App\Models\Association;
use App\Models\Event;
use App\Models\Member;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Asistencia: fichaje con QR y estadísticas por músico y por instrumento.
 */
class AttendanceService
{
    /** El QR sirve desde 3 h antes del acto hasta 12 h después. */
    public const HOURS_BEFORE = 3;

    public const HOURS_AFTER = 12;

    /** @return array{token: string, valido_desde: string, valido_hasta: string} */
    public function checkinCode(Event $event, bool $regenerate = false): array
    {
        if ($regenerate || ! $event->checkin_token) {
            $event->forceFill(['checkin_token' => Str::random(32)])->save();
        }

        return [
            'token'        => $event->checkin_token,
            'valido_desde' => $event->fecha_hora->copy()->subHours(self::HOURS_BEFORE)->toIso8601String(),
            'valido_hasta' => $event->fecha_hora->copy()->addHours(self::HOURS_AFTER)->toIso8601String(),
        ];
    }

    /**
     * Ficha al usuario en el acto del QR. Si no estaba convocado (p. ej. un
     * ensayo abierto) se le añade como confirmado.
     *
     * @return array{evento: array<string, mixed>, ya_fichado: bool, convocado: bool}
     */
    public function checkIn(User $user, string $token): array
    {
        $event = Event::with('association')->where('checkin_token', $token)->first();

        if (! $event || ! $event->association) {
            throw ValidationException::withMessages(['token' => __('Este código QR no es válido o ya no existe.')]);
        }

        $member = $event->association->members()
            ->whereHas('associationUser', fn ($q) => $q->where('user_id', $user->id))
            ->first();

        if (! $member) {
            throw ValidationException::withMessages(['token' => __('No eres miembro de :band.', ['band' => $event->association->name])]);
        }

        $now = now();
        if ($now->lt($event->fecha_hora->copy()->subHours(self::HOURS_BEFORE)) || $now->gt($event->fecha_hora->copy()->addHours(self::HOURS_AFTER))) {
            throw ValidationException::withMessages(['token' => __('Solo se puede fichar desde :before h antes del acto hasta :after h después.', [
                'before' => self::HOURS_BEFORE, 'after' => self::HOURS_AFTER,
            ])]);
        }

        $pivot = $event->members()->where('members.id', $member->id)->first()?->pivot;
        $alreadyCheckedIn = (bool) $pivot?->asistio;

        if ($pivot) {
            $event->members()->updateExistingPivot($member->id, ['asistio' => true]);
        } else {
            $event->members()->attach($member->id, [
                'estado'  => Event::ESTADO_CONFIRMADO,
                'asistio' => true,
                'notas'   => __('Fichado con QR sin estar convocado'),
            ]);
        }

        return [
            'evento'     => [
                'nombre'     => $event->nombre,
                'fecha_hora' => $event->fecha_hora->toIso8601String(),
                'lugar'      => $event->lugar,
                'asociacion' => $event->association->name,
            ],
            'ya_fichado' => $alreadyCheckedIn,
            'convocado'  => (bool) $pivot,
        ];
    }

    /**
     * Asistencia de cada músico a los actos pasados en las fechas dadas: de
     * los actos en los que se pasó lista (asistio no nulo), a cuántos fue.
     *
     * @return array<string, mixed>
     */
    public function stats(Association $association, Carbon $from, Carbon $to, ?string $type = null): array
    {
        $to = $to->copy()->min(now());

        $rows = DB::table('event_member')
            ->join('events', 'events.id', '=', 'event_member.event_id')
            ->where('events.association_id', $association->id)
            ->whereBetween('events.fecha_hora', [$from, $to])
            ->when($type, fn ($q) => $q->where('events.tipo', $type))
            ->whereNotNull('event_member.asistio')
            ->groupBy('event_member.member_id')
            ->selectRaw('event_member.member_id')
            ->selectRaw('COUNT(*) as controlados')
            ->selectRaw('SUM(CASE WHEN event_member.asistio = 1 THEN 1 ELSE 0 END) as asistidos')
            ->selectRaw('MAX(CASE WHEN event_member.asistio = 0 THEN events.fecha_hora END) as ultima_falta')
            ->get()
            ->keyBy('member_id');

        $eventsWithRollCall = DB::table('events')
            ->where('association_id', $association->id)
            ->whereBetween('fecha_hora', [$from, $to])
            ->when($type, fn ($q) => $q->where('tipo', $type))
            ->whereExists(fn ($q) => $q->from('event_member')->whereColumn('event_member.event_id', 'events.id')->whereNotNull('asistio'))
            ->count();

        $members = $association->members()
            ->with(['associationUser.user', 'instruments'])
            ->whereIn('members.status', [Member::STATUS_ACTIVE, Member::STATUS_ON_LEAVE])
            ->get()
            ->map(function (Member $m) use ($rows) {
                $row = $rows->get($m->id);
                $controlled = (int) ($row->controlados ?? 0);
                $attended = (int) ($row->asistidos ?? 0);
                $primary = $m->instruments->firstWhere('pivot.is_primary', true) ?? $m->instruments->first();

                return [
                    'id'           => $m->id,
                    'nombre'       => $m->associationUser?->user?->name ?: '—',
                    'instrumento'  => $primary?->name,
                    'estado'       => $m->status,
                    'controlados'  => $controlled,
                    'asistidos'    => $attended,
                    'faltas'       => $controlled - $attended,
                    'porcentaje'   => $controlled > 0 ? (int) round($attended / $controlled * 100) : null,
                    'ultima_falta' => $row->ultima_falta ?? null ? Carbon::parse($row->ultima_falta)->toDateString() : null,
                ];
            });

        $withData = $members->whereNotNull('porcentaje');

        $sections = $withData
            ->groupBy(fn ($m) => $m['instrumento'] ?? __('Sin instrumento'))
            ->map(fn ($group, $instrument) => [
                'instrumento' => $instrument,
                'musicos'     => $group->count(),
                'porcentaje'  => (int) round($group->sum('asistidos') / max(1, $group->sum('controlados')) * 100),
            ])
            ->sortBy('porcentaje')
            ->values();

        return [
            'desde'      => $from->toDateString(),
            'hasta'      => $to->toDateString(),
            'actos'      => $eventsWithRollCall,
            'media'      => $withData->isEmpty() ? null : (int) round($withData->sum('asistidos') / max(1, $withData->sum('controlados')) * 100),
            'en_riesgo'  => $withData->filter(fn ($m) => $m['controlados'] >= 3 && $m['porcentaje'] < 60)->count(),
            'secciones'  => $sections,
            // Primero quien menos asiste; los que aún no tienen datos, al final.
            'musicos'    => $members->sortBy([
                fn ($a, $b) => ($a['porcentaje'] ?? 101) <=> ($b['porcentaje'] ?? 101),
                fn ($a, $b) => $a['nombre'] <=> $b['nombre'],
            ])->values(),
        ];
    }
}
