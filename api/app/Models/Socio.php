<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Socio de la asociación (toque o no en la banda) que paga una cuota. */
class Socio extends Model
{
    public const PERIODICIDADES = ['mensual' => 12, 'trimestral' => 4, 'semestral' => 2, 'anual' => 1];

    public const FORMAS_PAGO = ['domiciliacion', 'efectivo', 'transferencia'];

    public const ESTADOS = ['activo', 'baja'];

    protected $fillable = [
        'association_id', 'member_id', 'numero_socio', 'nombre', 'apellidos', 'dni', 'email', 'telefono', 'direccion',
        'iban', 'bic', 'cuota', 'periodicidad', 'forma_pago', 'estado', 'fecha_alta', 'fecha_baja',
        'mandato_ref', 'mandato_fecha', 'notas',
    ];

    protected $casts = [
        'cuota'         => 'decimal:2',
        'numero_socio'  => 'integer',
        'fecha_alta'    => 'date',
        'fecha_baja'    => 'date',
        'mandato_fecha' => 'date',
    ];

    public function association(): BelongsTo
    {
        return $this->belongsTo(Association::class);
    }

    public function member(): BelongsTo
    {
        return $this->belongsTo(Member::class);
    }

    public function recibos(): HasMany
    {
        return $this->hasMany(RemesaRecibo::class);
    }

    public function fullName(): string
    {
        return trim("{$this->nombre} {$this->apellidos}");
    }

    /** Importe que paga al año según su periodicidad. */
    public function annualAmount(): float
    {
        return round((float) $this->cuota * (self::PERIODICIDADES[$this->periodicidad] ?? 1), 2);
    }
}
