<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    /** @use HasFactory<\Database\Factories\UserFactory> */
    use HasApiTokens, HasFactory, Notifiable;

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'name',
        'email',
        'phone',
        'password',
        'role',
    ];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var list<string>
     */
    protected $hidden = [
        'password',
        'remember_token',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
        ];
    }

    public function associations(): BelongsToMany
    {
        return $this->belongsToMany(Association::class, 'members')
            ->withPivot('role', 'stage_name', 'joined_at', 'status')
            ->withTimestamps();
    }

    public function members(): HasMany
    {
        return $this->hasMany(Member::class);
    }

    /**
     * Check if the user is admin of at least one association (panel admin access).
     */
    public function isAdmin(): bool
    {
        if ($this->role === 'admin') {
            return true;
        }

        return $this->associations()->wherePivot('role', 'admin')->exists();
    }

    /**
     * Associations where the user is admin.
     */
    public function adminAssociations(): BelongsToMany
    {
        return $this->associations()->wherePivot('role', 'admin');
    }
}
