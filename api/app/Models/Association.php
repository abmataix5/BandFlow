<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Association extends Model
{
    protected $fillable = [
        'name',
        'slug',
        'logo',
        'location',
        'phone',
        'email',
        'invite_code',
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
        return $this->belongsToMany(User::class, 'association_user')
            ->withPivot('role')
            ->withTimestamps();
    }

    public function admins(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'association_user')
            ->withPivot('role')
            ->withTimestamps()
            ->wherePivot('role', 'admin');
    }
}
