<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Recibo de un socio dentro de una remesa. Guarda una copia de sus datos bancarios. */
class RemesaRecibo extends Model
{
    public const ESTADOS = ['pendiente', 'cobrado', 'devuelto'];

    protected $fillable = [
        'remesa_id', 'socio_id', 'nombre', 'iban', 'bic', 'mandato_ref', 'mandato_fecha', 'importe',
        'secuencia', 'end_to_end_id', 'estado', 'motivo_devolucion',
    ];

    protected $casts = [
        'importe'       => 'decimal:2',
        'mandato_fecha' => 'date',
    ];

    public function remesa(): BelongsTo
    {
        return $this->belongsTo(Remesa::class);
    }

    public function socio(): BelongsTo
    {
        return $this->belongsTo(Socio::class);
    }
}
