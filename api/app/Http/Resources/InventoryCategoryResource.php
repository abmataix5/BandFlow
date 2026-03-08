<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class InventoryCategoryResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id'          => $this->id,
            'parent_id'   => $this->parent_id,
            'name'        => $this->name,
            'icon'        => $this->icon,
            'description' => $this->description,
            'sort_order'  => $this->sort_order,
            'items_count' => $this->whenCounted('items'),
            'children'    => $this->whenLoaded('children', fn () =>
                InventoryCategoryResource::collection($this->children)->resolve()
            ),
            'created_at'  => $this->created_at?->toIso8601String(),
        ];
    }
}
