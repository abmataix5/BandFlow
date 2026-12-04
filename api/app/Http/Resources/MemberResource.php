<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class MemberResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $associationUser = $this->resource->relationLoaded('associationUser') ? $this->associationUser : null;
        $user = $associationUser?->user;

        $tenure = $this->membership_since?->diff(now());

        return [
            'id'                 => $this->id,
            'user_id'            => $user?->id,
            'name'               => $user?->name,
            'first_name'         => $user?->first_name,
            'last_name'          => $user?->last_name,
            'email'              => $user?->email,
            'phone'              => $user?->phone,
            'role'               => $associationUser?->role,
            'status'             => $this->status,
            'leave_until'        => $this->leave_until?->format('Y-m-d'),
            'stage_name'         => $this->stage_name,
            'level'              => $this->level,
            'payment_percentage' => $this->payment_percentage ?? 100,
            'membership_since'   => $this->membership_since?->format('Y-m-d'),
            'tenure_years'       => $tenure?->y,
            'tenure_months'      => $tenure?->m,
            'joined_at'          => $associationUser?->joined_at?->toIso8601String(),
            'instruments'        => $this->whenLoaded('instruments', fn () => $this->instruments->map(fn ($instrument) => [
                'id'         => $instrument->id,
                'name'       => $instrument->name,
                'family'     => $instrument->family,
                'is_primary' => (bool) ($instrument->pivot->is_primary ?? false),
            ])->values(), []),
        ];
    }
}
