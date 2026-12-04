<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Lo que cobra un músico en un acto de una paga: su parte del bote y, si
 * condujo, el coche.
 */
class PayoutLine extends Model
{
    protected $fillable = [
        'payout_id',
        'payout_event_id',
        'member_id',
        'musico_nombre',
        'porcentaje',
        'participa',
        'reparto',
        'coche',
        'total',
    ];

    protected $casts = [
        'porcentaje' => 'integer',
        'participa'  => 'boolean',
        'reparto'    => 'decimal:2',
        'coche'      => 'decimal:2',
        'total'      => 'decimal:2',
    ];

    public function payout(): BelongsTo
    {
        return $this->belongsTo(Payout::class);
    }

    public function payoutEvent(): BelongsTo
    {
        return $this->belongsTo(PayoutEvent::class);
    }

    public function member(): BelongsTo
    {
        return $this->belongsTo(Member::class);
    }
}
