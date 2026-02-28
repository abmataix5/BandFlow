<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class MemberResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $au = $this->whenLoaded('associationUser');
        $user = $au?->user ?? $this->whenLoaded('user');

        $instruments = $this->whenLoaded('instruments', fn () => $this->instruments->map(fn ($i) => [
            'id'         => $i->id,
            'name'       => $i->name,
            'family'     => $i->family,
            'is_primary' => (bool) ($i->pivot->is_primary ?? false),
        ])->values()->all(), []);

        $membershipSince = $this->membership_since;
        $tenureYears = null;
        $tenureMonths = null;
        if ($membershipSince) {
            $diff = $membershipSince->diff(now());
            $tenureYears = $diff->y;
            $tenureMonths = $diff->m;
        }

        return [
            'id'               => $this->id,
            'user_id'          => $user?->id,
            'name'             => $user?->name,
            'first_name'       => $user?->first_name,
            'last_name'        => $user?->last_name,
            'email'            => $user?->email,
            'phone'            => $user?->phone,
            'role'             => $au?->role ?? $this->role,
            'status'           => $this->status,
            'leave_until'      => $this->leave_until?->format('Y-m-d'),
            'stage_name'          => $this->stage_name,
            'level'               => $this->level,
            'payment_percentage'  => $this->payment_percentage ?? 100,
            'membership_since'    => $membershipSince?->format('Y-m-d'),
            'tenure_years'     => $tenureYears,
            'tenure_months'    => $tenureMonths,
            'joined_at'        => $au?->joined_at?->toIso8601String(),
            'instruments'      => $instruments,
        ];
    }
}
