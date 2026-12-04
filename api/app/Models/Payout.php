<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Paga a los músicos: agrupa varios actos de calle y reparte lo cobrado.
 */
class Payout extends Model
{
    public const ESTADO_BORRADOR = 'borrador';

    public const ESTADO_PAGADA = 'pagada';

    protected $fillable = [
        'association_id',
        'nombre',
        'notas',
        'estado',
        'pagada_at',
        'calculada_at',
        'created_by',
    ];

    protected $casts = [
        'pagada_at'    => 'datetime',
        'calculada_at' => 'datetime',
    ];

    public function association(): BelongsTo
    {
        return $this->belongsTo(Association::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function events(): HasMany
    {
        return $this->hasMany(PayoutEvent::class)->orderBy('evento_fecha');
    }

    public function lines(): HasMany
    {
        return $this->hasMany(PayoutLine::class);
    }

    public function memberPayments(): HasMany
    {
        return $this->hasMany(PayoutMemberPayment::class);
    }

    public function isDraft(): bool
    {
        return $this->estado === self::ESTADO_BORRADOR;
    }
}
