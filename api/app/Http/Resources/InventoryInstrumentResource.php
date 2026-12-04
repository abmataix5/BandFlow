<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class InventoryInstrumentResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id'                   => $this->id,
            'name'                 => $this->name,
            'brand'                => $this->brand,
            'number'               => $this->number,
            'serial_number'        => $this->serial_number,
            'description'          => $this->description,
            'purchase_year'        => $this->purchase_year,
            'assigned_member_id'   => $this->assigned_member_id,
            'assigned_member'      => $this->whenLoaded('assignedMember', fn () => [
                'id'   => $this->assignedMember->id,
                'name' => $this->assignedMember->associationUser?->user?->name,
            ]),
            'assigned_custom_name' => $this->assigned_custom_name,
            'custom_attributes'    => $this->custom_attributes ?? [],
            'instrument_type_id'   => $this->instrument_type_id,
            'instrument_type'      => new InstrumentResource($this->whenLoaded('instrumentType')),
            'files'                => $this->whenLoaded('files', fn () => InventoryFileResource::collection($this->files), []),
            'created_at'           => $this->created_at?->toIso8601String(),
            'updated_at'           => $this->updated_at?->toIso8601String(),
        ];
    }
}
