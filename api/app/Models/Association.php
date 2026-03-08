<?php

namespace App\Models;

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
        'logo',
        'location',
        'phone',
        'email',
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
        'year_born'  => 'integer',
        'deleted_at' => 'datetime',
    ];

    public function joinRequests(): HasMany
    {
        return $this->hasMany(AssociationJoinRequest::class);
    }

    public function pendingJoinRequests(): HasMany
    {
        return $this->hasMany(AssociationJoinRequest::class)->where('status', 'pending');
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

    public function events(): HasMany
    {
        return $this->hasMany(Event::class);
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
        return $this->belongsToMany(User::class, 'association_user')
            ->withPivot('role', 'status', 'joined_at')
            ->withTimestamps()
            ->wherePivotIn('role', [AssociationUser::ROLE_OWNER, AssociationUser::ROLE_ADMIN]);
    }
}
