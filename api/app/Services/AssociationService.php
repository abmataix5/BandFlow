<?php

namespace App\Services;

use App\Models\Association;
use App\Models\AssociationUser;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class AssociationService
{
    private const LOGO_DISK = 'public';

    private const PROFILE_FIELDS = [
        'name', 'type', 'description', 'year_born',
        'location', 'address_line_1', 'address_line_2',
        'city', 'state', 'postal_code', 'country',
        'phone', 'email', 'nif',
    ];

    public function __construct(private MemberService $memberService) {}

    /**
     * Resuelve por ID o slug una asociación a la que pertenece el usuario.
     * La asociación devuelta lleva cargado el pivot (rol del usuario).
     */
    public function findForUser(User $user, string $idOrSlug): ?Association
    {
        return $user->associations()
            ->where(is_numeric($idOrSlug) ? 'associations.id' : 'associations.slug', $idOrSlug)
            ->first();
    }

    public function create(array $data, User $owner, ?UploadedFile $logo = null): Association
    {
        return DB::transaction(function () use ($data, $owner, $logo) {
            $association = Association::create([
                ...Arr::only($data, self::PROFILE_FIELDS),
                'slug'        => $this->uniqueSlug($data['slug'] ?? Str::slug($data['name'])),
                'logo'        => $logo ? $this->storeLogo($logo) : null,
                'invite_code' => $this->generateInviteCode(),
            ]);

            $this->memberService->attach($association, $owner, AssociationUser::ROLE_OWNER);

            return $association;
        });
    }

    public function update(Association $association, array $data, ?UploadedFile $logo = null): Association
    {
        $association->fill(Arr::only($data, self::PROFILE_FIELDS));

        if (array_key_exists('slug', $data)) {
            $association->slug = $this->uniqueSlug($data['slug'] ?? Str::slug($association->name), $association->id);
        }

        // Página pública de actos. Si se activa sin dirección, se usa el slug de la asociación.
        if (array_key_exists('public_slug', $data)) {
            $association->public_slug = $data['public_slug'] ?: null;
        }
        if (array_key_exists('public_events', $data)) {
            $association->public_events = (bool) $data['public_events'];
        }
        if ($association->public_events && ! $association->public_slug) {
            $association->public_slug = $this->uniquePublicSlug($association->slug, $association->id);
        }

        $previousLogo = null;

        if ($logo) {
            $previousLogo = $association->logo;
            $association->logo = $this->storeLogo($logo);
        }

        $association->save();

        if ($previousLogo) {
            Storage::disk(self::LOGO_DISK)->delete($previousLogo);
        }

        return $association;
    }

    private function storeLogo(UploadedFile $file): string
    {
        return $file->store('associations/logos', self::LOGO_DISK);
    }

    private function generateInviteCode(): string
    {
        // Sin caracteres ambiguos (0/O, 1/I) para que se pueda dictar.
        $alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

        do {
            $code = '';
            for ($i = 0; $i < 6; $i++) {
                $code .= $alphabet[random_int(0, strlen($alphabet) - 1)];
            }
        } while (Association::withTrashed()->where('invite_code', $code)->exists());

        return $code;
    }

    private function uniqueSlug(string $slug, ?int $exceptId = null): string
    {
        $base = $slug !== '' ? $slug : 'asociacion';
        $candidate = $base;
        $suffix = 1;

        while (
            Association::withTrashed()
                ->where('slug', $candidate)
                ->when($exceptId, fn ($q) => $q->whereKeyNot($exceptId))
                ->exists()
        ) {
            $candidate = $base.'-'.$suffix++;
        }

        return $candidate;
    }

    private function uniquePublicSlug(string $base, int $ignoreId): string
    {
        $candidate = $base;
        $suffix = 2;
        while (Association::where('public_slug', $candidate)->where('id', '!=', $ignoreId)->exists()) {
            $candidate = "{$base}-{$suffix}";
            $suffix++;
        }

        return $candidate;
    }
}
