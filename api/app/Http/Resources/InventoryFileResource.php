<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Adjunto (foto o documento) de un instrumento o ítem de inventario.
 */
class InventoryFileResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id'            => $this->id,
            'type'          => $this->type,
            'url'           => $this->url,
            'original_name' => $this->original_name,
            'size'          => $this->size,
            'mime_type'     => $this->mime_type,
            'sort_order'    => $this->sort_order,
        ];
    }
}
