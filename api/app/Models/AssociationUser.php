<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

class AssociationUser extends Model
{
    protected $table = 'association_user';

    public const ROLE_OWNER = 'owner';

    public const ROLE_ADMIN = 'admin';

    public const ROLE_MEMBER = 'member';

    public const ROLE_TREASURER = 'treasurer';

    public const ROLE_DIRECTOR = 'director';

    /** Roles con permisos de gestión sobre la asociación. */
    public const MANAGER_ROLES = [self::ROLE_OWNER, self::ROLE_ADMIN];

    /** Quién lleva la tesorería: la gestión más el tesorero. */
    public const TREASURY_ROLES = [self::ROLE_OWNER, self::ROLE_ADMIN, self::ROLE_TREASURER];

    /** Roles que se pueden asignar desde la ficha del miembro. */
    public const ASSIGNABLE_ROLES = [self::ROLE_OWNER, self::ROLE_ADMIN, self::ROLE_TREASURER, self::ROLE_MEMBER];

    public const STATUS_ACTIVE = 'active';

    public const STATUS_INVITED = 'invited';

    public const STATUS_SUSPENDED = 'suspended';

    protected $fillable = [
        'association_id',
        'user_id',
        'role',
        'status',
        'joined_at',
    ];

    protected $casts = [
        'joined_at' => 'datetime',
    ];

    public function association(): BelongsTo
    {
        return $this->belongsTo(Association::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function member(): HasOne
    {
        return $this->hasOne(Member::class);
    }

    public function isAdmin(): bool
    {
        return in_array($this->role, self::MANAGER_ROLES, true);
    }

    public function isOwner(): bool
    {
        return $this->role === self::ROLE_OWNER;
    }
}
