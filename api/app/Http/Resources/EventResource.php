<?php

namespace App\Http\Resources;

use App\Models\Event;
use App\Models\Member;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class EventResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id'                       => $this->id,
            'nombre'                   => $this->nombre,
            'fecha_hora'               => $this->fecha_hora->toIso8601String(),
            'lugar'                    => $this->lugar,
            'tipo'                     => $this->tipo,
            'tipo_personalizado'       => $this->tipo_personalizado,
            'numero_musicos'           => $this->numero_musicos,
            'transporte'               => $this->transporte,
            'uniforme'                 => $this->uniforme,
            'uniforme_personalizado'   => $this->uniforme_personalizado,
            'repertorio'               => $this->repertorio,
            'repertorio_personalizado' => $this->repertorio_personalizado,
            'descripcion'              => $this->descripcion,
            'tags'                     => $this->tags ?? [],
            'plantilla'                => $this->plantilla ?? [],
            'repertoire_id'            => $this->repertoire_id,
            'repertoire'               => $this->whenLoaded('repertoire', fn () => $this->repertoire ? ['id' => $this->repertoire->id, 'nombre' => $this->repertoire->nombre] : null),
            'importe_cobrado'          => $this->importe_cobrado ? (float) $this->importe_cobrado : null,
            'coste_transporte'         => $this->coste_transporte !== null ? (float) $this->coste_transporte : null,
            'num_coches'               => $this->num_coches,
            'precio_coche'             => $this->precio_coche !== null ? (float) $this->precio_coche : null,
            'porcentaje_banda'         => $this->porcentaje_banda ? (float) $this->porcentaje_banda : null,
            'forma_pago'               => $this->forma_pago,
            'forma_pago_personalizado' => $this->forma_pago_personalizado,
            'pagado'                   => (bool) $this->pagado,
            'cobrado_por_id'           => $this->cobrado_por_id,
            'nota_cobro'               => $this->nota_cobro,
            'cobrado_por'              => $this->whenLoaded('cobradoPor', fn () => [
                'id'   => $this->cobradoPor->id,
                'name' => $this->memberName($this->cobradoPor),
            ]),
            'members'                  => $this->whenLoaded('members', fn () => $this->members->map(fn (Member $member) => [
                'id'      => $member->id,
                'name'    => $this->memberName($member),
                'first_name' => $member->associationUser?->user?->first_name,
                'last_name'  => $member->associationUser?->user?->last_name,
                'status'     => $member->status,
                // Instrumento principal (o el primero): para ordenar y agrupar por secciones.
                'instrument' => $this->primaryInstrument($member),
                'estado'  => $member->pivot->estado ?? Event::ESTADO_PENDIENTE,
                'notas'   => $member->pivot->notas,
                // null = aún no se ha pasado lista
                'asistio'            => $member->pivot->asistio === null ? null : (bool) $member->pivot->asistio,
                'conductor'          => (bool) $member->pivot->conductor,
                // Respuesta del músico: motivo si no puede ir, y si se confirmó solo.
                'motivo'             => $member->pivot->motivo,
                'respondido_at'      => $member->pivot->respondido_at ? \Illuminate\Support\Carbon::parse($member->pivot->respondido_at)->toIso8601String() : null,
                'auto_confirmado'    => (bool) $member->pivot->auto_confirmado,
                'payment_percentage' => $member->payment_percentage ?? 100,
            ])->values(), []),
            // Paga en la que ya se ha liquidado este acto.
            'paga'                     => $this->whenLoaded('payoutEvent', fn () => $this->payoutEvent?->payout ? [
                'id'     => $this->payoutEvent->payout->id,
                'nombre' => $this->payoutEvent->payout->nombre,
                'estado' => $this->payoutEvent->payout->estado,
            ] : null),
            'created_at'               => $this->created_at->toIso8601String(),
            'updated_at'               => $this->updated_at->toIso8601String(),
        ];
    }

    /** @return array{id: int, name: string, family: ?string}|null */
    private function primaryInstrument(Member $member): ?array
    {
        if (! $member->relationLoaded('instruments')) {
            return null;
        }

        $instrument = $member->instruments->sortByDesc(fn ($i) => (int) $i->pivot->is_primary)->first();

        return $instrument ? ['id' => $instrument->id, 'name' => $instrument->name, 'family' => $instrument->family] : null;
    }

    private function memberName(Member $member): string
    {
        return $member->associationUser?->user?->name ?: '—';
    }
}
