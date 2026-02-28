<?php

namespace App\Services;

use App\Mail\MemberInvitationMail;
use App\Models\Association;
use App\Models\AssociationJoinRequest;
use App\Models\AssociationUser;
use App\Models\Member;
use App\Models\User;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Password;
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

        $au = AssociationUser::create([
            'association_id' => $association->id,
            'user_id'       => $owner->id,
            'role'          => AssociationUser::ROLE_OWNER,
            'status'        => AssociationUser::STATUS_ACTIVE,
            'joined_at'     => now(),
        ]);
        Member::create([
            'association_user_id' => $au->id,
            'status'              => Member::STATUS_ACTIVE,
        ]);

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
        return $association->associationUsers()
            ->where('user_id', $user->id)
            ->whereIn('role', [AssociationUser::ROLE_OWNER, AssociationUser::ROLE_ADMIN])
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
            $au = AssociationUser::create([
                'association_id' => $association->id,
                'user_id'       => $joinRequest->user_id,
                'role'          => AssociationUser::ROLE_MEMBER,
                'status'        => AssociationUser::STATUS_ACTIVE,
                'joined_at'     => now(),
            ]);
            Member::create([
                'association_user_id' => $au->id,
                'status'              => Member::STATUS_ACTIVE,
            ]);
        }

        return $joinRequest->fresh()->load('user');
    }

    public function updateMember(Association $association, int $memberId, array $data): Member
    {
        $member = $association->members()->with('associationUser.user')->findOrFail($memberId);
        $au   = $member->associationUser;
        $user = $au->user;

        if (array_key_exists('first_name', $data) || array_key_exists('last_name', $data)) {
            $user->update([
                'first_name' => $data['first_name'] ?? $user->first_name,
                'last_name'  => $data['last_name'] ?? $user->last_name,
            ]);
        } elseif (array_key_exists('name', $data)) {
            $parts = preg_split('/\s+/', trim($data['name'] ?? ''), 2);
            $user->update([
                'first_name' => $parts[0] ?? $user->first_name,
                'last_name'  => $parts[1] ?? '',
            ]);
        }
        if (array_key_exists('email', $data)) {
            $user->update(['email' => $data['email']]);
        }
        if (array_key_exists('phone', $data)) {
            $user->update(['phone' => $data['phone']]);
        }

        if (array_key_exists('role', $data)) {
            $newRole = $data['role'];
            if ($au->isAdmin() && ! in_array($newRole, [AssociationUser::ROLE_OWNER, AssociationUser::ROLE_ADMIN], true)) {
                $adminCount = $association->associationUsers()
                    ->whereIn('role', [AssociationUser::ROLE_OWNER, AssociationUser::ROLE_ADMIN])
                    ->count();
                if ($adminCount <= 1) {
                    abort(422, __('No puedes quitar el rol de administrador al último admin.'));
                }
            }
            $au->update(['role' => $newRole]);
        }

        $memberFillable = ['status', 'stage_name', 'level', 'payment_percentage', 'membership_since', 'leave_until'];
        foreach ($memberFillable as $field) {
            if (array_key_exists($field, $data)) {
                $val = $data[$field];
                if (in_array($field, ['leave_until', 'membership_since'], true) && ($val === '' || $val === null)) {
                    $val = null;
                }
                if ($field === 'level') {
                    $val = $this->validLevel($val);
                }
                if ($field === 'payment_percentage') {
                    $val = $val !== null && $val !== '' ? max(0, min(100, (int) $val)) : 100;
                }
                $member->{$field} = $val;
            }
        }

        $member->save();

        if (array_key_exists('instruments', $data)) {
            $sync = [];
            foreach ($data['instruments'] ?? [] as $inst) {
                $id = (int) ($inst['id'] ?? $inst['instrument_id'] ?? 0);
                if ($id) {
                    $sync[$id] = ['is_primary' => ! empty($inst['is_primary'])];
                }
            }
            $member->instruments()->sync($sync);
        }

        return $member->fresh()->load(['associationUser.user', 'instruments']);
    }

    public function removeMember(Association $association, int $memberId): void
    {
        $member = $association->members()->findOrFail($memberId);
        $au = $member->associationUser;

        $adminCount = $association->associationUsers()
            ->whereIn('role', [AssociationUser::ROLE_OWNER, AssociationUser::ROLE_ADMIN])
            ->count();
        if ($au->isAdmin() && $adminCount <= 1) {
            abort(422, __('No puedes eliminar al último administrador.'));
        }

        $member->delete();
        $au->delete();
    }

    /**
     * Crear miembro manualmente (admin). Si el usuario existe, lo añade; si no, crea la cuenta.
     */
    public function createMember(Association $association, array $data): Member
    {
        $email = strtolower(trim($data['email']));
        $user = User::where('email', $email)->first();

        if ($user) {
            if ($user->associations()->where('associations.id', $association->id)->exists()) {
                abort(422, __('Este usuario ya pertenece a la asociación.'));
            }
        } else {
            $parts = preg_split('/\s+/', trim($data['name'] ?? ''), 2);
            $user = User::create([
                'first_name' => $parts[0] ?? 'Usuario',
                'last_name'  => $parts[1] ?? '',
                'email'      => $email,
                'phone'      => $data['phone'] ?? null,
                'password'   => Hash::make(Str::random(32)),
            ]);
        }

        try {
            $token = Password::broker()->createToken($user);
            $resetUrl = rtrim(config('app.frontend_url'), '/')
                .'/reset-password?token='.$token.'&email='.urlencode($user->email);

            Mail::to($user->email)->send(new MemberInvitationMail($user, $association, $resetUrl));
        } catch (\Throwable $e) {
            \Illuminate\Support\Facades\Log::error('Error sending invitation email', [
                'email' => $user->email,
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
            ]);
        }

        $role = $data['role'] ?? AssociationUser::ROLE_MEMBER;
        if (! in_array($role, [AssociationUser::ROLE_MEMBER, AssociationUser::ROLE_ADMIN], true)) {
            $role = AssociationUser::ROLE_MEMBER;
        }

        $au = AssociationUser::create([
            'association_id' => $association->id,
            'user_id'        => $user->id,
            'role'           => $role,
            'status'         => AssociationUser::STATUS_ACTIVE,
            'joined_at'      => now(),
        ]);

        $memberStatus = $data['status'] ?? Member::STATUS_ACTIVE;
        if (! in_array($memberStatus, [Member::STATUS_ACTIVE, Member::STATUS_INACTIVE, Member::STATUS_ON_LEAVE], true)) {
            $memberStatus = Member::STATUS_ACTIVE;
        }

        $paymentPct = isset($data['payment_percentage']) ? max(0, min(100, (int) $data['payment_percentage'])) : 100;

        $member = Member::create([
            'association_user_id' => $au->id,
            'stage_name'          => $data['stage_name'] ?? null,
            'level'               => $this->validLevel($data['level'] ?? null),
            'payment_percentage'  => (int) $paymentPct,
            'membership_since'    => ! empty($data['membership_since']) ? $data['membership_since'] : null,
            'status'              => $memberStatus,
            'leave_until'         => ($memberStatus === Member::STATUS_ON_LEAVE && ! empty($data['leave_until']))
                ? $data['leave_until']
                : null,
        ]);

        if (! empty($data['instruments'])) {
            $sync = [];
            foreach ($data['instruments'] as $inst) {
                $id = (int) ($inst['id'] ?? $inst['instrument_id'] ?? 0);
                if ($id) {
                    $sync[$id] = ['is_primary' => ! empty($inst['is_primary'])];
                }
            }
            $member->instruments()->sync($sync);
        }

        return $member->fresh()->load(['associationUser.user', 'instruments']);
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

    private function validLevel(?string $level): ?string
    {
        $valid = [Member::LEVEL_AMATEUR, Member::LEVEL_AMATEUR_PLUS, Member::LEVEL_PROFESIONAL];
        return $level && in_array($level, $valid, true) ? $level : null;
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
