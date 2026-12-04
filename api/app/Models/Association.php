<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasManyThrough;
use Illuminate\Database\Eloquent\SoftDeletes;

class Association extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'name',
        'slug',
        'public_slug',
        'public_events',
        'logo',
        'location',
        'phone',
        'email',
        'nif',
        'sepa_creditor_id',
        'sepa_iban',
        'sepa_bic',
        'invite_code',
        'type',
        'description',
        'year_born',
        'address_line_1',
        'address_line_2',
        'city',
        'state',
        'postal_code',
        'country',
    ];

    protected $casts = [
        'year_born'     => 'integer',
        'public_events' => 'boolean',
        'deleted_at'    => 'datetime',
    ];

    public function joinRequests(): HasMany
    {
        return $this->hasMany(AssociationJoinRequest::class);
    }

    public function pendingJoinRequests(): HasMany
    {
        return $this->joinRequests()->where('status', AssociationJoinRequest::STATUS_PENDING);
    }

    public function associationUsers(): HasMany
    {
        return $this->hasMany(AssociationUser::class);
    }

    public function users(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'association_user')
            ->withPivot('role', 'status', 'joined_at')
            ->withTimestamps();
    }

    public function members(): HasManyThrough
    {
        return $this->hasManyThrough(
            Member::class,
            AssociationUser::class,
            'association_id',
            'association_user_id',
            'id',
            'id'
        );
    }

    public function financeMovements(): HasMany
    {
        return $this->hasMany(FinanceMovement::class);
    }

    public function payouts(): HasMany
    {
        return $this->hasMany(Payout::class);
    }

    public function notices(): HasMany
    {
        return $this->hasMany(Notice::class);
    }

    public function events(): HasMany
    {
        return $this->hasMany(Event::class);
    }

    public function socios(): HasMany
    {
        return $this->hasMany(Socio::class);
    }

    public function remesas(): HasMany
    {
        return $this->hasMany(Remesa::class);
    }

    public function clients(): HasMany
    {
        return $this->hasMany(Client::class);
    }

    public function quotes(): HasMany
    {
        return $this->hasMany(Quote::class);
    }

    public function works(): HasMany
    {
        return $this->hasMany(Work::class);
    }

    public function repertoires(): HasMany
    {
        return $this->hasMany(Repertoire::class);
    }

    public function inventoryInstruments(): HasMany
    {
        return $this->hasMany(InventoryInstrument::class);
    }

    public function inventoryCategories(): HasMany
    {
        return $this->hasMany(InventoryCategory::class);
    }

    public function inventoryItems(): HasMany
    {
        return $this->hasMany(InventoryItem::class);
    }

    public function admins(): BelongsToMany
    {
        return $this->users()->wherePivotIn('role', AssociationUser::MANAGER_ROLES);
    }

    /**
     * Rol del usuario en esta asociación (null si no pertenece a ella).
     *
     * Cuando la asociación se ha cargado a través de `$user->associations()`
     * se reutiliza el pivot ya cargado y no se lanza ninguna consulta.
     */
    public function roleFor(User $user): ?string
    {
        $pivot = $this->relationLoaded('pivot') ? $this->getRelation('pivot') : null;

        if ($pivot && (int) $pivot->user_id === (int) $user->getKey()) {
            return $pivot->role;
        }

        return $this->associationUsers()->where('user_id', $user->getKey())->value('role');
    }

    public function isManagedBy(User $user): bool
    {
        return in_array($this->roleFor($user), AssociationUser::MANAGER_ROLES, true);
    }

    /** Propietarios, administradores y tesoreros pueden llevar la tesorería. */
    public function handlesTreasury(User $user): bool
    {
        return in_array($this->roleFor($user), AssociationUser::TREASURY_ROLES, true);
    }

    public function managersCount(): int
    {
        return $this->associationUsers()->whereIn('role', AssociationUser::MANAGER_ROLES)->count();
    }

    /**
     * URL pública (relativa al host de la API) del logo.
     */
    protected function logoUrl(): Attribute
    {
        return Attribute::get(fn () => $this->logo ? '/storage/'.$this->logo : null);
    }
}
