<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class InventoryItemResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id'                => $this->id,
            'category_id'       => $this->category_id,
            'name'              => $this->name,
            'brand'             => $this->brand,
            'description'       => $this->description,
            'quantity'          => $this->quantity,
            'serial_number'     => $this->serial_number,
            'purchase_year'     => $this->purchase_year,
            'custom_attributes' => $this->custom_attributes ?? [],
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
