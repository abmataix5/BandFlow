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
            'name'           => $data['name'],
            'slug'           => $slug,
            'logo'           => $logoPath,
            'type'           => $data['type'] ?? null,
            'description'    => $data['description'] ?? null,
            'year_born'      => $data['year_born'] ?? null,
            'location'       => $data['location'] ?? null,
            'address_line_1' => $data['address_line_1'] ?? null,
            'address_line_2' => $data['address_line_2'] ?? null,
            'city'           => $data['city'] ?? null,
            'state'          => $data['state'] ?? null,
            'postal_code'    => $data['postal_code'] ?? null,
            'country'        => $data['country'] ?? null,
            'phone'          => $data['phone'] ?? null,
            'email'          => $data['email'] ?? null,
            'invite_code'    => $this->generateInviteCode(),
        ]);

        $association->users()->attach($owner->id, ['role' => 'admin', 'joined_at' => now()]);

        return $association;
    }

    public function update(Association $association, array $data, ?string $logoPath = null): Association
    {
        $fillable = [
            'name', 'type', 'description', 'year_born',
            'location', 'address_line_1', 'address_line_2',
            'city', 'state', 'postal_code', 'country',
            'phone', 'email',
        ];

        foreach ($fillable as $field) {
            if (array_key_exists($field, $data)) {
                $val = $data[$field];
                if ($field === 'year_born' && ($val === '' || $val === null)) {
                    $val = null;
                }
                $association->{$field} = $val;
            }
        }

        if (array_key_exists('slug', $data)) {
            $slug = $data['slug'] ?? Str::slug($association->name);
            $association->slug = $this->ensureUniqueSlug($slug, $association->id);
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

        if ($user->associations()->where('associations.id', $association->id)->exists()) {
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
            $association->users()->attach($joinRequest->user_id, ['role' => 'member', 'joined_at' => now()]);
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
