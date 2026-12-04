<?php

namespace App\Services;

use App\Mail\MemberInvitationMail;
use App\Models\Association;
use App\Models\AssociationUser;
use App\Models\Member;
use App\Models\User;
use App\Support\PersonName;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Relations\Relation;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class MemberService
{
    public const PER_PAGE_OPTIONS = [15, 50, 100, 200, 500];

    public const DEFAULT_PER_PAGE = 50;

    /** Años de antigüedad a partir de los que empieza cada medalla. */
    private const TENURE_TIERS = [
        'bronze'   => [0, 10],
        'silver'   => [10, 25],
        'gold'     => [25, 50],
        'platinum' => [50, null],
    ];

    private const MEMBER_RELATIONS = ['associationUser.user', 'instruments'];

    /** Órdenes admitidos en el listado; el primero es el de por defecto. */
    public const SORT_OPTIONS = ['first_name', 'last_name', 'instrument', 'tenure'];

    /** Nombre del instrumento principal del miembro (o el primero, si no marcó ninguno). */
    private const PRIMARY_INSTRUMENT_SQL = '(select instruments.name from member_instrument
        join instruments on instruments.id = member_instrument.instrument_id
        where member_instrument.member_id = members.id
        order by member_instrument.is_primary desc, instruments.name limit 1)';

    /**
     * Recuento de miembros por estado.
     *
     * @return array{active: int, inactive: int, on_leave: int}
     */
    public function summary(Association $association): array
    {
        $counts = $association->members()
            ->toBase()
            ->selectRaw('members.status, count(*) as total')
            ->groupBy('members.status')
            ->pluck('total', 'status');

        return [
            'active'   => (int) ($counts[Member::STATUS_ACTIVE] ?? 0),
            'inactive' => (int) ($counts[Member::STATUS_INACTIVE] ?? 0),
            'on_leave' => (int) ($counts[Member::STATUS_ON_LEAVE] ?? 0),
        ];
    }

    /**
     * Lista filtrada de miembros. Devuelve un paginador, o una colección
     * completa cuando se pide `per_page=all`.
     *
     * @param  array{name?: ?string, instrument_id?: ?int, tenure?: ?string, per_page?: int|string|null}  $filters
     * @return LengthAwarePaginator<int, Member>|Collection<int, Member>
     */
    public function list(Association $association, array $filters = []): LengthAwarePaginator|Collection
    {
        $query = $association->members()
            ->select('members.*')
            ->join('users', 'association_user.user_id', '=', 'users.id')
            ->with(self::MEMBER_RELATIONS);

        $this->applyNameFilter($query, $filters['name'] ?? null);

        if (! empty($filters['instrument_id'])) {
            $query->whereHas('instruments', fn (Builder $q) => $q->whereKey($filters['instrument_id']));
        }

        if (! empty($filters['status'])) {
            $query->where('members.status', $filters['status']);
        }

        $this->applyTenureFilter($query, $filters['tenure'] ?? null);
        $this->applySort($query, $filters['sort'] ?? null);

        $perPage = $filters['per_page'] ?? self::DEFAULT_PER_PAGE;

        if ($perPage === 'all' || (int) $perPage <= 0) {
            return $query->get();
        }

        $perPage = in_array((int) $perPage, self::PER_PAGE_OPTIONS, true) ? (int) $perPage : self::DEFAULT_PER_PAGE;

        return $query->paginate($perPage)->withQueryString();
    }

    /**
     * Instrumentos que toca algún miembro de la asociación, con cuántos lo tocan.
     * Sirve para el filtro: no tiene sentido ofrecer instrumentos que nadie toca.
     *
     * @return \Illuminate\Support\Collection<int, array{id: int, name: string, family: ?string, count: int}>
     */
    public function instrumentFacets(Association $association): \Illuminate\Support\Collection
    {
        return DB::table('instruments')
            ->join('member_instrument', 'member_instrument.instrument_id', '=', 'instruments.id')
            ->join('members', 'members.id', '=', 'member_instrument.member_id')
            ->join('association_user', 'association_user.id', '=', 'members.association_user_id')
            ->where('association_user.association_id', $association->id)
            ->groupBy('instruments.id', 'instruments.name', 'instruments.family')
            ->orderBy('instruments.name')
            ->get(['instruments.id', 'instruments.name', 'instruments.family', DB::raw('count(distinct members.id) as count')])
            ->map(fn ($row) => [
                'id'     => (int) $row->id,
                'name'   => $row->name,
                'family' => $row->family,
                'count'  => (int) $row->count,
            ]);
    }

    /**
     * Da de alta a un usuario en la asociación con su ficha de miembro.
     */
    public function attach(Association $association, User $user, string $role = AssociationUser::ROLE_MEMBER, array $memberAttributes = []): Member
    {
        return DB::transaction(function () use ($association, $user, $role, $memberAttributes) {
            $associationUser = AssociationUser::firstOrCreate(
                ['association_id' => $association->id, 'user_id' => $user->id],
                ['role' => $role, 'status' => AssociationUser::STATUS_ACTIVE, 'joined_at' => now()],
            );

            return $associationUser->member()->firstOrCreate([], $memberAttributes + [
                'status' => Member::STATUS_ACTIVE,
            ]);
        });
    }

    /**
     * Crear miembro manualmente (admin). Si el usuario ya existe se le añade;
     * si no, se crea la cuenta y se le invita a establecer su contraseña.
     */
    public function create(Association $association, array $data): Member
    {
        $email = Str::lower(trim($data['email']));

        $member = DB::transaction(function () use ($association, $data, $email) {
            $user = User::where('email', $email)->first();

            if ($user && $association->associationUsers()->where('user_id', $user->id)->exists()) {
                throw ValidationException::withMessages([
                    'email' => [__('Este usuario ya pertenece a la asociación.')],
                ]);
            }

            if (! $user) {
                [$firstName, $lastName] = PersonName::split($data['name'] ?? '', 'Usuario');

                $user = User::create([
                    'first_name' => $firstName,
                    'last_name'  => $lastName,
                    'email'      => $email,
                    'phone'      => $data['phone'] ?? null,
                    'password'   => Str::random(32),
                ]);
            }

            $status = $data['status'] ?? Member::STATUS_ACTIVE;

            $member = $this->attach($association, $user, $data['role'] ?? AssociationUser::ROLE_MEMBER, [
                'stage_name'         => $data['stage_name'] ?? null,
                'level'              => $data['level'] ?? null,
                'payment_percentage' => $data['payment_percentage'] ?? 100,
                'membership_since'   => $data['membership_since'] ?? null,
                'status'             => $status,
                'leave_until'        => $status === Member::STATUS_ON_LEAVE ? ($data['leave_until'] ?? null) : null,
            ]);

            if (! empty($data['instruments'])) {
                $this->syncInstruments($member, $data['instruments']);
            }

            return $member;
        });

        $member->load(self::MEMBER_RELATIONS);

        $this->sendInvitation($member->associationUser->user, $association);

        return $member;
    }

    public function update(Association $association, Member $member, array $data, User $actor): Member
    {
        $member->loadMissing('associationUser.user');
        $associationUser = $member->associationUser;
        $user = $associationUser->user;

        DB::transaction(function () use ($association, $member, $associationUser, $user, $data, $actor) {
            $this->updateUserProfile($user, $association, $data);

            if (array_key_exists('role', $data) && $data['role'] !== $associationUser->role) {
                $this->changeRole($association, $associationUser, $data['role'], $actor);
            }

            $attributes = Arr::only($data, [
                'status', 'stage_name', 'level', 'payment_percentage', 'membership_since', 'leave_until',
            ]);

            if (array_key_exists('payment_percentage', $attributes)) {
                $attributes['payment_percentage'] ??= 100;
            }

            $member->fill($attributes)->save();

            if (array_key_exists('instruments', $data)) {
                $this->syncInstruments($member, $data['instruments'] ?? []);
            }
        });

        return $member->fresh(self::MEMBER_RELATIONS);
    }

    public function remove(Association $association, Member $member, User $actor): void
    {
        $associationUser = $member->associationUser;

        if ($associationUser->isOwner() && $association->roleFor($actor) !== AssociationUser::ROLE_OWNER) {
            throw new AuthorizationException(__('Solo un propietario puede eliminar a otro propietario.'));
        }

        if ($associationUser->isAdmin() && $association->managersCount() <= 1) {
            abort(422, __('No puedes eliminar al último administrador.'));
        }

        DB::transaction(function () use ($member, $associationUser) {
            $member->delete();
            $associationUser->delete();
        });
    }

    /**
     * Busca cada palabra en nombre, apellidos o email (portable entre MySQL y SQLite).
     */
    private function applyNameFilter(Builder|Relation $query, ?string $search): void
    {
        $terms = preg_split('/\s+/', trim((string) $search), -1, PREG_SPLIT_NO_EMPTY) ?: [];

        foreach ($terms as $term) {
            $like = '%'.addcslashes($term, '%_\\').'%';

            $query->where(fn (Builder $q) => $q
                ->whereLike('users.first_name', $like)
                ->orWhereLike('users.last_name', $like)
                ->orWhereLike('users.email', $like));
        }
    }

    private function applySort(Builder|Relation $query, ?string $sort): void
    {
        $sort = in_array($sort, self::SORT_OPTIONS, true) ? $sort : self::SORT_OPTIONS[0];

        match ($sort) {
            'last_name' => $query->orderBy('users.last_name')->orderBy('users.first_name'),
            // Por sección: instrumento principal (sin instrumento, al final) y, dentro, por apellidos.
            'instrument' => $query
                ->orderByRaw('('.self::PRIMARY_INSTRUMENT_SQL.') is null')
                ->orderByRaw(self::PRIMARY_INSTRUMENT_SQL)
                ->orderBy('users.last_name')
                ->orderBy('users.first_name'),
            // Más antiguos primero; los que no tienen fecha, al final.
            'tenure' => $query
                ->orderByRaw('members.membership_since is null')
                ->orderBy('members.membership_since')
                ->orderBy('users.last_name'),
            default => $query->orderBy('users.first_name')->orderBy('users.last_name'),
        };

        $query->orderBy('members.id');
    }

    private function applyTenureFilter(Builder|Relation $query, ?string $tier): void
    {
        if (! $tier || ! isset(self::TENURE_TIERS[$tier])) {
            return;
        }

        [$minYears, $maxYears] = self::TENURE_TIERS[$tier];

        $query->whereNotNull('members.membership_since');

        if ($minYears > 0) {
            $query->where('members.membership_since', '<=', now()->subYears($minYears));
        }

        if ($maxYears !== null) {
            $query->where('members.membership_since', '>', now()->subYears($maxYears));
        }
    }

    private function updateUserProfile(User $user, Association $association, array $data): void
    {
        $attributes = Arr::only($data, ['first_name', 'last_name', 'phone']);

        if (! array_key_exists('first_name', $data) && ! array_key_exists('last_name', $data) && array_key_exists('name', $data)) {
            [$firstName, $lastName] = PersonName::split($data['name'], $user->first_name);
            $attributes['first_name'] = $firstName;
            $attributes['last_name'] = $lastName;
        }

        if (array_key_exists('last_name', $attributes)) {
            $attributes['last_name'] ??= '';
        }

        if (array_key_exists('email', $data) && Str::lower($data['email']) !== Str::lower($user->email)) {
            // El email es la credencial de acceso. Si la cuenta también pertenece a otras
            // asociaciones (o es super admin), un admin de esta no puede reasignarla.
            $sharedAccount = $user->is_super_admin
                || $user->associationUsers()->where('association_id', '!=', $association->id)->exists();

            if ($sharedAccount) {
                throw ValidationException::withMessages([
                    'email' => [__('Este usuario pertenece a más de una asociación: solo él puede cambiar su email.')],
                ]);
            }

            $attributes['email'] = Str::lower($data['email']);
        }

        if ($attributes !== []) {
            $user->update($attributes);
        }
    }

    private function changeRole(Association $association, AssociationUser $target, string $newRole, User $actor): void
    {
        $involvesOwner = $target->isOwner() || $newRole === AssociationUser::ROLE_OWNER;

        if ($involvesOwner && $association->roleFor($actor) !== AssociationUser::ROLE_OWNER) {
            throw new AuthorizationException(__('Solo un propietario puede asignar o retirar el rol de propietario.'));
        }

        $losesManagement = $target->isAdmin() && ! in_array($newRole, AssociationUser::MANAGER_ROLES, true);

        if ($losesManagement && $association->managersCount() <= 1) {
            abort(422, __('No puedes quitar el rol de administrador al último admin.'));
        }

        $target->update(['role' => $newRole]);
    }

    /**
     * @param  array<int, array{id?: int, instrument_id?: int, is_primary?: bool}>  $instruments
     */
    private function syncInstruments(Member $member, array $instruments): void
    {
        $sync = [];

        foreach ($instruments as $instrument) {
            $id = (int) ($instrument['id'] ?? $instrument['instrument_id'] ?? 0);

            if ($id) {
                $sync[$id] = ['is_primary' => ! empty($instrument['is_primary'])];
            }
        }

        $member->instruments()->sync($sync);
    }

    /**
     * El alta no debe fallar porque el servidor de correo no responda:
     * se registra el error y el admin puede reenviar la invitación más tarde.
     */
    private function sendInvitation(User $user, Association $association): void
    {
        try {
            $token = Password::broker()->createToken($user);
            $resetUrl = rtrim(config('app.frontend_url'), '/')
                .'/reset-password?token='.$token.'&email='.urlencode($user->email);

            Mail::to($user->email)->send(new MemberInvitationMail($user, $association, $resetUrl));
        } catch (\Throwable $e) {
            Log::error('Error sending invitation email', [
                'user_id' => $user->id,
                'error'   => $e->getMessage(),
            ]);
        }
    }
}
