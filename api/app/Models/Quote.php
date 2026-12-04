<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Presupuesto de una actuación (también se imprime como contrato). */
class Quote extends Model
{
    public const ESTADO_BORRADOR = 'borrador';

    public const ESTADO_ENVIADO = 'enviado';

    public const ESTADO_ACEPTADO = 'aceptado';

    public const ESTADO_RECHAZADO = 'rechazado';

    public const ESTADOS = [self::ESTADO_BORRADOR, self::ESTADO_ENVIADO, self::ESTADO_ACEPTADO, self::ESTADO_RECHAZADO];

    protected $fillable = [
        'association_id', 'client_id', 'numero', 'titulo', 'fecha_evento', 'lugar', 'tipo_evento', 'num_musicos',
        'lineas', 'iva_pct', 'subtotal', 'total', 'condiciones', 'notas', 'estado', 'valido_hasta', 'event_id',
        'enviado_at', 'respondido_at',
    ];

    protected $casts = [
        'fecha_evento'  => 'datetime',
        'valido_hasta'  => 'date',
        'lineas'        => 'array',
        'iva_pct'       => 'decimal:2',
        'subtotal'      => 'decimal:2',
        'total'         => 'decimal:2',
        'num_musicos'   => 'integer',
        'enviado_at'    => 'datetime',
        'respondido_at' => 'datetime',
    ];

    public function association(): BelongsTo
    {
        return $this->belongsTo(Association::class);
    }

    public function client(): BelongsTo
    {
        return $this->belongsTo(Client::class);
    }

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }
}
