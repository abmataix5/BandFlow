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
            'id'       => $this->id,
            'name'     => $this->name,
            'slug'     => $this->slug,
            'logo'     => $this->logo ? '/storage/'.$this->logo : null,
            'location' => $this->location,
            'phone'    => $this->phone,
            'email'    => $this->email,
            'role'     => $role,
        ];

        if ($role === 'admin' && $this->invite_code) {
            $data['invite_code'] = $this->invite_code;
        }

        return $data;
    }
}
