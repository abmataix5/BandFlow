<?php

namespace App\Http\Resources;

use App\Models\Association;
use App\Models\AssociationUser;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Association
 */
class AssociationResource extends JsonResource
{
    private ?string $role = null;

    /**
     * Fija el rol del usuario cuando aún no hay pivot cargado (p. ej. al crear).
     */
    public function withRole(string $role): static
    {
        $this->role = $role;

        return $this;
    }

    public function toArray(Request $request): array
    {
        $role = $this->role
            ?? ($request->user() ? $this->resource->roleFor($request->user()) : null)
            ?? AssociationUser::ROLE_MEMBER;

        return [
            'id'             => $this->id,
            'name'           => $this->name,
            'slug'           => $this->slug,
            'public_slug'    => $this->public_slug,
            'public_events'  => (bool) $this->public_events,
            'logo'           => $this->logo_url,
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
            'nif'            => $this->nif,
            'role'           => $role,
            // El código de invitación solo lo ven quienes gestionan la asociación.
            'invite_code'    => $this->when(
                in_array($role, AssociationUser::MANAGER_ROLES, true) && $this->invite_code,
                $this->invite_code,
            ),
        ];
    }
}
