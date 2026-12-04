<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Cliente de actuaciones: comisión de fiestas, ayuntamiento, cofradía… */
class Client extends Model
{
    public const TIPOS = ['comision_fiestas', 'ayuntamiento', 'cofradia', 'asociacion', 'empresa', 'particular', 'otro'];

    protected $fillable = ['association_id', 'nombre', 'tipo', 'nif', 'contacto', 'email', 'telefono', 'direccion', 'notas'];

    public function association(): BelongsTo
    {
        return $this->belongsTo(Association::class);
    }

    public function quotes(): HasMany
    {
        return $this->hasMany(Quote::class);
    }
}
