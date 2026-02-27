<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class AssociationResource extends JsonResource
{
    /**
     * El rol del usuario sobre esta asociación se pasa como additional data.
     * Uso: (new AssociationResource($assoc))->additional(['role' => 'admin'])
     */
    public function toArray(Request $request): array
    {
        $role = $this->additional['role'] ?? 'member';

        $data = [
            'id'             => $this->id,
            'name'           => $this->name,
            'slug'           => $this->slug,
            'logo'           => $this->logo ? '/storage/'.$this->logo : null,
            'type'           => $this->type,
            'description'    => $this->description,
            'year_born'      => $this->year_born,
            'location'       => $this->location,
            'address_line_1' => $this->address_line_1,
            'address_line_2' => $this->address_line_2,
            'city'           => $this->city,
            'state'          => $this->state,
            'postal_code'    => $this->postal_code,
            'country'        => $this->country,
            'phone'          => $this->phone,
            'email'          => $this->email,
            'role'           => $role,
        ];

        if (in_array($role, ['admin', 'owner']) && $this->invite_code) {
            $data['invite_code'] = $this->invite_code;
        }

        return $data;
    }
}
