<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class InventoryInstrumentResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $member = $this->whenLoaded('assignedMember', function () {
            $au   = $this->assignedMember->associationUser;
            $user = $au?->user;
            return [
                'id'   => $this->assignedMember->id,
                'name' => $user?->name ?? $au?->user?->name,
            ];
        });

        return [
            'id'                   => $this->id,
            'name'                 => $this->name,
            'brand'                => $this->brand,
            'number'               => $this->number,
            'serial_number'        => $this->serial_number,
            'description'          => $this->description,
            'purchase_year'        => $this->purchase_year,
            'assigned_member_id'   => $this->assigned_member_id,
            'assigned_member'      => $member,
            'assigned_custom_name' => $this->assigned_custom_name,
            'custom_attributes'    => $this->custom_attributes ?? [],
            'instrument_type_id'   => $this->instrument_type_id,
            'instrument_type'      => $this->whenLoaded('instrumentType', fn () => [
                'id'     => $this->instrumentType->id,
                'name'   => $this->instrumentType->name,
                'family' => $this->instrumentType->family,
            ]),
            'files'   => $this->whenLoaded('files', fn () => $this->files->map(fn ($f) => [
                'id'            => $f->id,
                'type'          => $f->type,
                'url'           => $f->url,
                'original_name' => $f->original_name,
                'size'          => $f->size,
                'mime_type'     => $f->mime_type,
                'sort_order'    => $f->sort_order,
            ])->values()->all(), []),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
