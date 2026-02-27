<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasManyThrough;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    /** @use HasFactory<\Database\Factories\UserFactory> */
    use HasApiTokens, HasFactory, Notifiable, SoftDeletes;

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'first_name',
        'last_name',
        'email',
        'phone',
        'password',
        'avatar',
        'locale',
        'timezone',
        'is_super_admin',
        'is_active',
        'last_login_at',
        'last_login_ip',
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
            'is_super_admin' => 'boolean',
            'is_active' => 'boolean',
            'last_login_at' => 'datetime',
        ];
    }

    /**
     * Nombre completo (first_name + last_name).
     */
    public function getNameAttribute(): string
    {
        return trim("{$this->first_name} {$this->last_name}");
    }

    /**
     * Asociaciones a través de association_user (rol contextual).
     */
    public function associationUsers(): HasMany
    {
        return $this->hasMany(AssociationUser::class);
    }

    /**
     * Asociaciones (para compatibilidad).
     */
    public function associations(): BelongsToMany
    {
        return $this->belongsToMany(Association::class, 'association_user')
            ->withPivot('role', 'status', 'joined_at')
            ->withTimestamps();
    }

    public function members(): HasManyThrough
    {
        return $this->hasManyThrough(
            Member::class,
            AssociationUser::class,
            'user_id',
            'association_user_id',
            'id',
            'id'
        );
    }

    /**
     * Acceso al panel admin: super_admin o admin de alguna asociación.
     */
    public function isAdmin(): bool
    {
        if ($this->is_super_admin) {
            return true;
        }

        return $this->associationUsers()
            ->whereIn('role', [AssociationUser::ROLE_OWNER, AssociationUser::ROLE_ADMIN])
            ->exists();
    }

    /**
     * Asociaciones donde el usuario es owner o admin.
     */
    public function adminAssociations(): BelongsToMany
    {
        return $this->associations()
            ->wherePivotIn('role', [AssociationUser::ROLE_OWNER, AssociationUser::ROLE_ADMIN]);
    }
}
