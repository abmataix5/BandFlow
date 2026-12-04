<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * Un acto dentro de una paga, con las cifras del reparto congeladas.
 */
class PayoutEvent extends Model
{
    protected $fillable = [
        'payout_id',
        'event_id',
        'evento_nombre',
        'evento_fecha',
        'importe',
        'transporte',
        'transporte_tipo',
        'porcentaje_banda',
        'banda',
        'bote',
        'participantes',
        'cuota',
        'repartido',
        'coches',
        'beneficio_banda',
        'cobrado',
        'avisos',
    ];

    protected $casts = [
        'evento_fecha'     => 'datetime',
        'importe'          => 'decimal:2',
        'transporte'       => 'decimal:2',
        'porcentaje_banda' => 'decimal:2',
        'banda'            => 'decimal:2',
        'bote'             => 'decimal:2',
        'participantes'    => 'integer',
        'cuota'            => 'decimal:2',
        'repartido'        => 'decimal:2',
        'coches'           => 'decimal:2',
        'beneficio_banda'  => 'decimal:2',
        'cobrado'          => 'boolean',
        'avisos'           => 'array',
    ];

    public function payout(): BelongsTo
    {
        return $this->belongsTo(Payout::class);
    }

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    public function lines(): HasMany
    {
        return $this->hasMany(PayoutLine::class);
    }
}
