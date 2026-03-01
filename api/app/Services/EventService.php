<?php

namespace App\Services;

use App\Models\Association;
use App\Models\Event;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;

class EventService
{
    public function __construct(private AssociationService $associationService) {}

    public function findForUser(User $user, string $idOrSlug): ?Association
    {
        return $this->associationService->findForUser($user, $idOrSlug);
    }

    public function isAdmin(Association $association, User $user): bool
    {
        return $this->associationService->isAdmin($association, $user);
    }

    public function list(Association $association, array $params = []): LengthAwarePaginator
    {
        $perPage = (int) ($params['per_page'] ?? 15);
        $perPage = in_array($perPage, [15, 50, 100, 200, 500], true) ? $perPage : 15;

        $sort = ($params['sort'] ?? 'asc') === 'desc' ? 'desc' : 'asc';
        $query = $association->events()
            ->with(['members.associationUser.user', 'cobradoPor.associationUser.user'])
            ->orderBy('fecha_hora', $sort);

        // Usar hora del servidor para activos/pasados (evita problemas con reloj del cliente)
        $filter = $params['filter'] ?? null;
        if ($filter === 'activos') {
            $query->where('fecha_hora', '>=', Carbon::now());
        } elseif ($filter === 'pasados') {
            $query->where('fecha_hora', '<', Carbon::now());
        } else {
            if (! empty($params['from'])) {
                $query->where('fecha_hora', '>=', Carbon::parse($params['from']));
            }
            if (! empty($params['to'])) {
                $query->where('fecha_hora', '<=', Carbon::parse($params['to']));
            }
        }
        if (! empty($params['tipos'])) {
            $tipos = is_array($params['tipos']) ? $params['tipos'] : explode(',', $params['tipos']);
            $tipos = array_map('trim', array_filter($tipos));
            if (! empty($tipos)) {
                $query->whereIn('tipo', $tipos);
            }
        } elseif (! empty($params['tipo'])) {
            $query->where('tipo', $params['tipo']);
        }

        return $query->paginate($perPage);
    }

    public function create(Association $association, array $data): Event
    {
        $event = $association->events()->create([
            'nombre' => $data['nombre'],
            'fecha_hora' => $data['fecha_hora'],
            'lugar' => $data['lugar'] ?? null,
            'tipo' => $data['tipo'],
            'tipo_personalizado' => $data['tipo_personalizado'] ?? null,
            'numero_musicos' => $data['numero_musicos'] ?? null,
            'transporte' => $data['transporte'] ?? null,
            'uniforme' => $data['uniforme'] ?? null,
            'uniforme_personalizado' => $data['uniforme_personalizado'] ?? null,
            'repertorio' => $data['repertorio'] ?? null,
            'repertorio_personalizado' => $data['repertorio_personalizado'] ?? null,
            'descripcion' => $data['descripcion'] ?? null,
            'tags' => $data['tags'] ?? null,
        ]);

        if (! empty($data['members'])) {
            $this->syncMembers($event, $data['members'], $association);
        }

        return $event->fresh(['members.associationUser.user']);
    }

    public function update(Event $event, array $data, Association $association): Event
    {
        $event->update([
            'nombre' => $data['nombre'] ?? $event->nombre,
            'fecha_hora' => $data['fecha_hora'] ?? $event->fecha_hora,
            'lugar' => array_key_exists('lugar', $data) ? $data['lugar'] : $event->lugar,
            'tipo' => $data['tipo'] ?? $event->tipo,
            'tipo_personalizado' => array_key_exists('tipo_personalizado', $data) ? $data['tipo_personalizado'] : $event->tipo_personalizado,
            'numero_musicos' => array_key_exists('numero_musicos', $data) ? $data['numero_musicos'] : $event->numero_musicos,
            'transporte' => array_key_exists('transporte', $data) ? $data['transporte'] : $event->transporte,
            'uniforme' => array_key_exists('uniforme', $data) ? $data['uniforme'] : $event->uniforme,
            'uniforme_personalizado' => array_key_exists('uniforme_personalizado', $data) ? $data['uniforme_personalizado'] : $event->uniforme_personalizado,
            'repertorio' => array_key_exists('repertorio', $data) ? $data['repertorio'] : $event->repertorio,
            'repertorio_personalizado' => array_key_exists('repertorio_personalizado', $data) ? $data['repertorio_personalizado'] : $event->repertorio_personalizado,
            'descripcion' => array_key_exists('descripcion', $data) ? $data['descripcion'] : $event->descripcion,
            'tags' => array_key_exists('tags', $data) ? $data['tags'] : $event->tags,
            'importe_cobrado' => array_key_exists('importe_cobrado', $data) ? $data['importe_cobrado'] : $event->importe_cobrado,
            'coste_transporte' => array_key_exists('coste_transporte', $data) ? $data['coste_transporte'] : $event->coste_transporte,
            'porcentaje_banda' => array_key_exists('porcentaje_banda', $data) ? $data['porcentaje_banda'] : $event->porcentaje_banda,
            'forma_pago' => array_key_exists('forma_pago', $data) ? $data['forma_pago'] : $event->forma_pago,
            'forma_pago_personalizado' => array_key_exists('forma_pago_personalizado', $data) ? $data['forma_pago_personalizado'] : $event->forma_pago_personalizado,
            'pagado' => array_key_exists('pagado', $data) ? $data['pagado'] : $event->pagado,
            'cobrado_por_id' => array_key_exists('cobrado_por_id', $data) ? $data['cobrado_por_id'] : $event->cobrado_por_id,
            'nota_cobro' => array_key_exists('nota_cobro', $data) ? $data['nota_cobro'] : $event->nota_cobro,
        ]);

        if (array_key_exists('members', $data)) {
            $this->syncMembers($event, $data['members'], $association);
        }

        if (array_key_exists('cobrado_por_id', $data) && $data['cobrado_por_id']) {
            $memberBelongsToAssociation = $association->members()->where('members.id', $data['cobrado_por_id'])->exists();
            if (! $memberBelongsToAssociation) {
                $event->update(['cobrado_por_id' => null]);
            }
        }

        return $event->fresh(['members.associationUser.user', 'cobradoPor.associationUser.user']);
    }

    public function delete(Event $event): void
    {
        $event->delete();
    }

    public function syncMembers(Event $event, array $members, Association $association): void
    {
        $memberIds = $association->members()->pluck('members.id')->toArray();
        $existingPivots = [];
        foreach ($event->members as $m) {
            $existingPivots[$m->id] = $m->pivot;
        }
        $sync = [];

        foreach ($members as $m) {
            $memberId = is_array($m) ? ($m['id'] ?? $m['member_id'] ?? null) : $m;
            if (! $memberId || ! in_array((int) $memberId, $memberIds, true)) {
                continue;
            }
            $estado = is_array($m) ? ($m['estado'] ?? 'pendiente') : 'pendiente';
            $notas = is_array($m) ? ($m['notas'] ?? null) : null;
            $pivot = ['estado' => $estado, 'notas' => $notas];
            $existing = $existingPivots[$memberId] ?? null;
            if ($existing && $existing->asistio !== null) {
                $pivot['asistio'] = $existing->asistio;
            }
            $sync[(int) $memberId] = $pivot;
        }

        $event->members()->sync($sync);
    }

    public function updateAttendance(Event $event, array $attendance, Association $association): Event
    {
        $eventMemberIds = $event->members()->pluck('members.id')->toArray();

        foreach ($attendance as $item) {
            $memberId = is_array($item) ? ($item['id'] ?? $item['member_id'] ?? null) : null;
            if (! $memberId || ! in_array((int) $memberId, $eventMemberIds, true)) {
                continue;
            }
            if (! array_key_exists('asistio', $item ?? [])) {
                continue;
            }
            $asistio = (bool) $item['asistio'];
            $notas = isset($item['notas']) ? (is_string($item['notas']) ? trim($item['notas']) : null) : null;

            $event->members()->updateExistingPivot((int) $memberId, [
                'asistio' => $asistio,
                'notas' => $notas ?: null,
            ]);
        }

        return $event->fresh(['members.associationUser.user']);
    }
}
