<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Event extends Model
{
    public const TIPO_ENSAYO = 'ensayo';

    public const TIPO_CONCIERTO = 'concierto';

    public const TIPO_CALLE = 'calle';

    public const TIPO_PERSONALIZADO = 'personalizado';

    public const TRANSPORTE_BUS = 'bus';

    public const TRANSPORTE_COCHE = 'coche';

    public const TRANSPORTE_SIN = 'sin';

    public const UNIFORME_VERANO = 'verano';

    public const UNIFORME_CHAQUETA = 'chaqueta';

    public const UNIFORME_COMPLETO = 'completo';

    public const UNIFORME_CAMISETA = 'camiseta';

    public const UNIFORME_PERSONALIZADO = 'personalizado';

    public const REPERTORIO_COMPLETO = 'completo';

    public const REPERTORIO_PERSONALIZADO = 'personalizado';

    public const ESTADO_CONFIRMADO = 'confirmado';

    public const ESTADO_PENDIENTE = 'pendiente';

    public const ESTADO_RECHAZADO = 'rechazado';

    public const FORMA_PAGO_TRANSFERENCIA = 'transferencia';

    public const FORMA_PAGO_EFECTIVO = 'efectivo';

    public const FORMA_PAGO_PERSONALIZADO = 'personalizado';

    public const TAG_ENTRADA = 'entrada';

    public const TAG_DINAR = 'dinar';

    public const TAG_SOPAR = 'sopar';

    public const TAG_POSTDINAR = 'postdinar';

    public const TAG_POSTSOPAR = 'postsopar';

    public const TAG_TODO_EL_DIA = 'todo_el_dia';

    public const TAG_PERSONALIZADA = 'personalizada';

    public const TIPOS = [self::TIPO_ENSAYO, self::TIPO_CONCIERTO, self::TIPO_CALLE, self::TIPO_PERSONALIZADO];

    public const TRANSPORTES = [self::TRANSPORTE_BUS, self::TRANSPORTE_COCHE, self::TRANSPORTE_SIN];

    public const UNIFORMES = [
        self::UNIFORME_VERANO, self::UNIFORME_CHAQUETA, self::UNIFORME_COMPLETO,
        self::UNIFORME_CAMISETA, self::UNIFORME_PERSONALIZADO,
    ];

    public const REPERTORIOS = [self::REPERTORIO_COMPLETO, self::REPERTORIO_PERSONALIZADO];

    public const ESTADOS = [self::ESTADO_CONFIRMADO, self::ESTADO_PENDIENTE, self::ESTADO_RECHAZADO];

    public const FORMAS_PAGO = [self::FORMA_PAGO_TRANSFERENCIA, self::FORMA_PAGO_EFECTIVO, self::FORMA_PAGO_PERSONALIZADO];

    public static function tagPresets(): array
    {
        return [
            self::TAG_ENTRADA,
            self::TAG_DINAR,
            self::TAG_SOPAR,
            self::TAG_POSTDINAR,
            self::TAG_POSTSOPAR,
            self::TAG_TODO_EL_DIA,
            self::TAG_PERSONALIZADA,
        ];
    }

    protected $fillable = [
        'association_id',
        'nombre',
        'fecha_hora',
        'lugar',
        'tipo',
        'tipo_personalizado',
        'numero_musicos',
        'transporte',
        'uniforme',
        'uniforme_personalizado',
        'repertorio',
        'repertorio_personalizado',
        'repertoire_id',
        'descripcion',
        'tags',
        'plantilla',
        'checkin_token',
        'importe_cobrado',
        'coste_transporte',
        'num_coches',
        'precio_coche',
        'porcentaje_banda',
        'forma_pago',
        'forma_pago_personalizado',
        'pagado',
        'cobrado_por_id',
        'nota_cobro',
    ];

    /** El código del QR solo lo ve la dirección (vía AttendanceController). */
    protected $hidden = ['checkin_token'];

    protected $casts = [
        'fecha_hora' => 'datetime',
        'tags' => 'array',
        'plantilla' => 'array',
        'numero_musicos' => 'integer',
        'importe_cobrado' => 'decimal:2',
        'coste_transporte' => 'decimal:2',
        'num_coches' => 'integer',
        'precio_coche' => 'decimal:2',
        'porcentaje_banda' => 'decimal:2',
        'pagado' => 'boolean',
    ];

    public function association(): BelongsTo
    {
        return $this->belongsTo(Association::class);
    }

    public function members(): BelongsToMany
    {
        return $this->belongsToMany(Member::class, 'event_member')
            ->withPivot('estado', 'notas', 'asistio', 'conductor', 'motivo', 'respondido_at', 'auto_confirmado')
            ->withTimestamps();
    }

    /** Repertorio de la biblioteca vinculado al acto (programa con partituras). */
    public function repertoire(): BelongsTo
    {
        return $this->belongsTo(Repertoire::class);
    }

    public function cobradoPor(): BelongsTo
    {
        return $this->belongsTo(Member::class, 'cobrado_por_id');
    }

    /** Paga en la que está incluido este acto, si ya se ha liquidado. */
    public function payoutEvent(): HasOne
    {
        return $this->hasOne(PayoutEvent::class);
    }

    public function isStreet(): bool
    {
        return $this->tipo === self::TIPO_CALLE;
    }
}
