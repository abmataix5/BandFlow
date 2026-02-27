<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class UserResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id'           => $this->id,
            'name'         => $this->name,
            'first_name'   => $this->first_name,
            'last_name'    => $this->last_name,
            'email'        => $this->email,
            'phone'        => $this->phone,
            'is_admin'     => $this->isAdmin(),
            'associations' => $this->whenLoaded('associations', function () {
                return $this->associations->map(fn ($a) => [
                    'id'   => $a->id,
                    'name' => $a->name,
                    'slug' => $a->slug,
                    'logo' => $a->logo ? '/storage/'.$a->logo : null,
                    'role' => $a->pivot->role,
                ]);
            }),
        ];
    }
}
