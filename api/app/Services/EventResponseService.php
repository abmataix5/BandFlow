<?php

namespace App\Services;

use App\Mail\EventDeclinedMail;
use App\Models\Association;
use App\Models\AssociationUser;
use App\Models\Event;
use App\Models\Member;
use App\Models\Notice;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\ValidationException;

/**
 * Respuestas de los músicos a las convocatorias.
 *
 * - «No puedo ir» deja un aviso abierto para la dirección y le envía un correo,
 *   para que busque sustituto.
 * - Quien no responde queda confirmado automáticamente 48 horas antes del acto.
 */
class EventResponseService
{
    /** Horas antes del acto en las que una convocatoria sin responder se confirma sola. */
    public const AUTO_CONFIRM_HOURS = 48;

    public function respond(Association $association, Member $member, Event $event, string $estado, ?string $motivo): void
    {
        if ($event->fecha_hora->isPast()) {
            throw ValidationException::withMessages(['estado' => __('Este acto ya ha pasado: ya no se puede cambiar la respuesta.')]);
        }

        // Dentro de las 48 h ya no se puede dejar sin responder: contaría como confirmado.
        if ($estado === Event::ESTADO_PENDIENTE && $event->fecha_hora->lte(self::deadlineFrom(now()))) {
            throw ValidationException::withMessages(['estado' => __('Faltan menos de 48 horas: indica si vas o no.')]);
        }

        $motivo = is_string($motivo) ? trim($motivo) : '';
        $previous = $event->members()->whereKey($member->id)->first()?->pivot?->estado;

        DB::transaction(function () use ($association, $member, $event, $estado, $motivo, $previous) {
            $event->members()->updateExistingPivot($member->id, [
                'estado'          => $estado,
                'motivo'          => $motivo !== '' ? $motivo : null,
                'respondido_at'   => $estado === Event::ESTADO_PENDIENTE ? null : now(),
                'auto_confirmado' => false,
            ]);

            $openNotice = $association->notices()->open()
                ->where('type', Notice::TYPE_EVENT_DECLINED)
                ->where('event_id', $event->id)
                ->where('member_id', $member->id)
                ->first();

            if ($estado === Event::ESTADO_RECHAZADO) {
                if ($openNotice) {
                    $openNotice->update(['message' => $motivo !== '' ? $motivo : null]);
                } else {
                    $association->notices()->create([
                        'type'      => Notice::TYPE_EVENT_DECLINED,
                        'event_id'  => $event->id,
                        'member_id' => $member->id,
                        'message'   => $motivo !== '' ? $motivo : null,
                    ]);
                }
            } elseif ($openNotice) {
                // Si vuelve a poder ir, el aviso deja de tener sentido.
                $openNotice->update(['resolved_at' => now()]);
            }
        });

        if ($estado === Event::ESTADO_RECHAZADO && $previous !== Event::ESTADO_RECHAZADO) {
            $this->mailManagers($association, $member, $event, $motivo);
        }
    }

    /**
     * Confirma las convocatorias sin responder de los actos que empiezan en las
     * próximas 48 horas. Solo actos futuros: no altera lo ya celebrado.
     *
     * @return int Convocatorias confirmadas
     */
    public function autoConfirmDue(?Association $association = null): int
    {
        $eventIds = Event::query()
            ->when($association, fn ($q) => $q->where('association_id', $association->id))
            ->where('fecha_hora', '>', now())
            ->where('fecha_hora', '<=', self::deadlineFrom(now()))
            ->pluck('id');

        if ($eventIds->isEmpty()) {
            return 0;
        }

        return DB::table('event_member')
            ->whereIn('event_id', $eventIds)
            ->where('estado', Event::ESTADO_PENDIENTE)
            ->update([
                'estado'          => Event::ESTADO_CONFIRMADO,
                'auto_confirmado' => true,
                'respondido_at'   => now(),
                'updated_at'      => now(),
            ]);
    }

    /** Momento a partir del cual un acto entra en la ventana de autoconfirmación. */
    public static function deadlineFrom(\DateTimeInterface $now): \Illuminate\Support\Carbon
    {
        return \Illuminate\Support\Carbon::instance($now)->addHours(self::AUTO_CONFIRM_HOURS);
    }

    private function mailManagers(Association $association, Member $member, Event $event, string $motivo): void
    {
        $member->loadMissing('associationUser.user');
        $memberUserId = $member->associationUser?->user_id;

        $recipients = $association->users()
            ->wherePivotIn('role', AssociationUser::MANAGER_ROLES)
            ->where('users.id', '!=', $memberUserId)
            ->pluck('email')
            ->filter()
            ->unique();

        foreach ($recipients as $email) {
            try {
                Mail::to($email)->send(new EventDeclinedMail($association, $event, $member, $motivo !== '' ? $motivo : null));
            } catch (\Throwable $e) {
                // El aviso ya queda en la campana del panel aunque el correo falle.
                Log::warning('No se pudo enviar el aviso de baja', ['email' => $email, 'event' => $event->id, 'error' => $e->getMessage()]);
            }
        }
    }
}
