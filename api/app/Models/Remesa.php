<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Remesa de recibos domiciliados (fichero SEPA pain.008 para el banco). */
class Remesa extends Model
{
    public const ESTADO_GENERADA = 'generada';

    public const ESTADO_COBRADA = 'cobrada';

    protected $fillable = ['association_id', 'concepto', 'fecha_cobro', 'estado', 'num_recibos', 'total', 'msg_id', 'finance_movement_id', 'created_by'];

    protected $casts = [
        'fecha_cobro' => 'date',
        'total'       => 'decimal:2',
        'num_recibos' => 'integer',
    ];

    public function association(): BelongsTo
    {
        return $this->belongsTo(Association::class);
    }

    public function recibos(): HasMany
    {
        return $this->hasMany(RemesaRecibo::class)->orderBy('nombre');
    }

    public function financeMovement(): BelongsTo
    {
        return $this->belongsTo(FinanceMovement::class);
    }
}
