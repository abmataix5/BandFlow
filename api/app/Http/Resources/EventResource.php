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
                    'asistio' => $m->pivot->asistio,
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
            'members' => $members,
            'created_at' => $this->created_at->toIso8601String(),
            'updated_at' => $this->updated_at->toIso8601String(),
        ];
    }
}
