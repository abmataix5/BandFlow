<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Ingreso o gasto general de la banda (fuera de los actos de calle).
 */
class FinanceMovement extends Model
{
    public const TIPO_INGRESO = 'ingreso';

    public const TIPO_GASTO = 'gasto';

    public const TIPOS = [self::TIPO_INGRESO, self::TIPO_GASTO];

    public const CATEGORIAS = [
        self::TIPO_INGRESO => ['cuotas_socios', 'subvencion', 'donacion', 'patrocinio', 'loteria', 'venta', 'otros'],
        self::TIPO_GASTO   => ['material', 'reparaciones', 'partituras', 'uniformes', 'transporte', 'alquiler', 'seguros', 'formacion', 'comidas', 'otros'],
    ];

    public const METODOS = ['efectivo', 'transferencia', 'tarjeta', 'bizum', 'otro'];

    protected $fillable = [
        'association_id',
        'tipo',
        'categoria',
        'concepto',
        'importe',
        'fecha',
        'metodo',
        'notas',
        'created_by',
    ];

    protected $casts = [
        'importe' => 'decimal:2',
        'fecha'   => 'date',
    ];

    public function association(): BelongsTo
    {
        return $this->belongsTo(Association::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function toApi(): array
    {
        return [
            'id'         => $this->id,
            'tipo'       => $this->tipo,
            'categoria'  => $this->categoria,
            'concepto'   => $this->concepto,
            'importe'    => (float) $this->importe,
            'fecha'      => $this->fecha->toDateString(),
            'metodo'     => $this->metodo,
            'notas'      => $this->notas,
            'creado_por' => $this->creator?->name,
        ];
    }
}
