<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Obra de la biblioteca de partituras de la banda. */
class Work extends Model
{
    public const GENEROS = [
        'pasodoble', 'marcha_mora', 'marcha_cristiana', 'marcha_procesional', 'marcha',
        'sinfonica', 'banda_sonora', 'zarzuela', 'pop', 'himno', 'otro',
    ];

    protected $fillable = [
        'association_id', 'titulo', 'compositor', 'arreglista', 'genero',
        'duracion_segundos', 'dificultad', 'audio_url', 'notas',
    ];

    protected $casts = [
        'duracion_segundos' => 'integer',
        'dificultad'        => 'integer',
    ];

    public function association(): BelongsTo
    {
        return $this->belongsTo(Association::class);
    }

    public function parts(): HasMany
    {
        return $this->hasMany(WorkPart::class)->orderBy('nombre');
    }

    public function repertoires(): BelongsToMany
    {
        return $this->belongsToMany(Repertoire::class)->withPivot('orden');
    }
}
