<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasOneThrough;

class Member extends Model
{
    public const STATUS_ACTIVE = 'active';

    public const STATUS_INACTIVE = 'inactive';

    public const STATUS_ON_LEAVE = 'on_leave';

    public const LEVEL_AMATEUR = 'amateur';

    public const LEVEL_AMATEUR_PLUS = 'amateur_plus';

    public const LEVEL_PROFESIONAL = 'profesional';

    protected $fillable = [
        'association_user_id',
        'stage_name',
        'level',
        'payment_percentage',
        'membership_since',
        'status',
        'leave_until',
    ];

    protected $casts = [
        'leave_until'         => 'date',
        'membership_since'   => 'date',
        'payment_percentage' => 'integer',
    ];

    public function isActive(): bool
    {
        return $this->status === self::STATUS_ACTIVE;
    }

    public function isInactive(): bool
    {
        return $this->status === self::STATUS_INACTIVE;
    }

    public function isOnLeave(): bool
    {
        return $this->status === self::STATUS_ON_LEAVE;
    }

    public function associationUser(): BelongsTo
    {
        return $this->belongsTo(AssociationUser::class);
    }

    public function association(): HasOneThrough
    {
        return $this->hasOneThrough(
            Association::class,
            AssociationUser::class,
            'id',
            'id',
            'association_user_id',
            'association_id'
        );
    }

    public function user(): HasOneThrough
    {
        return $this->hasOneThrough(
            User::class,
            AssociationUser::class,
            'id',
            'id',
            'association_user_id',
            'user_id'
        );
    }

    /**
     * Rol contextual (desde association_user).
     */
    public function getRoleAttribute(): ?string
    {
        return $this->associationUser?->role;
    }

    public function instruments(): BelongsToMany
    {
        return $this->belongsToMany(Instrument::class, 'member_instrument')
            ->withPivot('is_primary')
            ->withTimestamps();
    }

    public function events(): BelongsToMany
    {
        return $this->belongsToMany(Event::class, 'event_member')
            ->withPivot('estado', 'notas', 'asistio', 'conductor', 'motivo', 'respondido_at', 'auto_confirmado')
            ->withTimestamps();
    }
}
