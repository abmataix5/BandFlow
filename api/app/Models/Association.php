<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

class Association extends Model
{
    protected $fillable = [
        'name',
        'slug',
        'logo',
        'invite_code',
    ];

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
