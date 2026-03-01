<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class EventResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $members = $this->whenLoaded('members', function () {
            return $this->members->map(function ($m) {
                $user = $m->associationUser?->user;
                $name = $user ? trim(($user->first_name ?? '') . ' ' . ($user->last_name ?? '')) : '—';
                return [
                    'id' => $m->id,
                    'name' => $name ?: '—',
                    'estado' => $m->pivot->estado ?? 'pendiente',
                    'notas' => $m->pivot->notas ?? null,
                    'asistio' => (bool) $m->pivot->asistio,
                ];
            })->values()->all();
        }, []);

        return [
            'id' => $this->id,
            'nombre' => $this->nombre,
            'fecha_hora' => $this->fecha_hora->toIso8601String(),
            'lugar' => $this->lugar,
            'tipo' => $this->tipo,
            'tipo_personalizado' => $this->tipo_personalizado,
            'numero_musicos' => $this->numero_musicos,
            'transporte' => $this->transporte,
            'uniforme' => $this->uniforme,
            'uniforme_personalizado' => $this->uniforme_personalizado,
            'repertorio' => $this->repertorio,
            'repertorio_personalizado' => $this->repertorio_personalizado,
            'descripcion' => $this->descripcion,
            'tags' => $this->tags ?? [],
            'importe_cobrado' => $this->importe_cobrado ? (float) $this->importe_cobrado : null,
            'coste_transporte' => $this->coste_transporte !== null ? (float) $this->coste_transporte : null,
            'porcentaje_banda' => $this->porcentaje_banda ? (float) $this->porcentaje_banda : null,
            'forma_pago' => $this->forma_pago,
            'forma_pago_personalizado' => $this->forma_pago_personalizado,
            'pagado' => (bool) $this->pagado,
            'cobrado_por_id' => $this->cobrado_por_id,
            'nota_cobro' => $this->nota_cobro,
            'cobrado_por' => $this->whenLoaded('cobradoPor', fn () => [
                'id' => $this->cobradoPor->id,
                'name' => $this->cobradoPor->associationUser?->user
                    ? trim(($this->cobradoPor->associationUser->user->first_name ?? '') . ' ' . ($this->cobradoPor->associationUser->user->last_name ?? ''))
                    : '—',
            ]),
            'members' => $members,
            'created_at' => $this->created_at->toIso8601String(),
            'updated_at' => $this->updated_at->toIso8601String(),
        ];
    }
}
