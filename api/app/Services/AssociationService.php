<?php

namespace App\Services;

use App\Models\Association;
use App\Models\AssociationJoinRequest;
use App\Models\User;
use Illuminate\Support\Str;

class AssociationService
{
    public function create(array $data, User $owner, ?string $logoPath = null): Association
    {
        $slug = $data['slug'] ?? Str::slug($data['name']);
        $slug = $this->ensureUniqueSlug($slug);

        $association = Association::create([
            'name'        => $data['name'],
            'slug'        => $slug,
            'logo'        => $logoPath,
            'location'    => $data['location'] ?? null,
            'phone'       => $data['phone'] ?? null,
            'email'       => $data['email'] ?? null,
            'invite_code' => $this->generateInviteCode(),
        ]);

        $association->users()->attach($owner->id, ['role' => 'admin']);

        return $association;
    }

    public function update(Association $association, array $data, ?string $logoPath = null): Association
    {
        if (isset($data['name'])) {
            $association->name = $data['name'];
        }

        if (array_key_exists('slug', $data)) {
            $slug = $data['slug'] ?? Str::slug($association->name);
            $association->slug = $this->ensureUniqueSlug($slug, $association->id);
        }

        if (array_key_exists('location', $data)) {
            $association->location = $data['location'];
        }

        if (array_key_exists('phone', $data)) {
            $association->phone = $data['phone'];
        }

        if (array_key_exists('email', $data)) {
            $association->email = $data['email'];
        }

        if ($logoPath) {
            $association->logo = $logoPath;
        }

        $association->save();

        return $association->fresh();
    }

    public function findForUser(User $user, string $idOrSlug): ?Association
    {
        $query = $user->associations();

        if (is_numeric($idOrSlug)) {
            $query->where('associations.id', $idOrSlug);
        } else {
            $query->where('associations.slug', $idOrSlug);
        }

        return $query->first();
    }

    public function isAdmin(Association $association, User $user): bool
    {
        return $association->users()
            ->where('user_id', $user->id)
            ->wherePivot('role', 'admin')
            ->exists();
    }

    public function createJoinRequest(User $user, string $slug): AssociationJoinRequest
    {
        $slug = strtolower(trim($slug));
        $association = Association::where('slug', $slug)->firstOrFail();

        if ($user->associations()->where('association_id', $association->id)->exists()) {
            abort(422, __('Ya perteneces a esta asociación.'));
        }

        $existing = AssociationJoinRequest::where('association_id', $association->id)
            ->where('user_id', $user->id)
            ->first();

        if ($existing) {
            if ($existing->isPending()) {
                abort(422, __('Ya tienes una solicitud pendiente para esta asociación.'));
            }
            $existing->update(['status' => 'pending']);

            return $existing->fresh();
        }

        return AssociationJoinRequest::create([
            'association_id' => $association->id,
            'user_id'        => $user->id,
            'status'         => 'pending',
        ]);
    }

    public function processJoinRequest(Association $association, int $requestId, string $status): AssociationJoinRequest
    {
        $joinRequest = AssociationJoinRequest::where('association_id', $association->id)
            ->where('id', $requestId)
            ->where('status', 'pending')
            ->firstOrFail();

        $joinRequest->update(['status' => $status]);

        if ($status === 'accepted') {
            $association->users()->attach($joinRequest->user_id, ['role' => 'member']);
        }

        return $joinRequest->fresh()->load('user');
    }

    public function storeLogo($file): string
    {
        return $file->store('associations/logos', 'public');
    }

    private function generateInviteCode(): string
    {
        $chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        do {
            $code = '';
            for ($i = 0; $i < 6; $i++) {
                $code .= $chars[random_int(0, strlen($chars) - 1)];
            }
        } while (Association::where('invite_code', $code)->exists());

        return $code;
    }

    private function ensureUniqueSlug(string $slug, ?int $excludeId = null): string
    {
        $base    = $slug;
        $counter = 1;

        while (
            Association::where('slug', $slug)
                ->when($excludeId, fn ($q) => $q->where('id', '!=', $excludeId))
                ->exists()
        ) {
            $slug = $base.'-'.$counter;
            $counter++;
        }

        return $slug;
    }
}
