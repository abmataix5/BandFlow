<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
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

    public function users(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'members')
            ->withPivot('role', 'stage_name', 'joined_at', 'status')
            ->withTimestamps();
    }

    public function members(): HasMany
    {
        return $this->hasMany(Member::class);
    }

    public function admins(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'members')
            ->withPivot('role', 'stage_name', 'joined_at', 'status')
            ->withTimestamps()
            ->wherePivot('role', 'admin');
    }
}
