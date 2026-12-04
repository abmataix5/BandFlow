<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** Programa de concierto: obras en orden, p. ej. "Concierto 56". */
class Repertoire extends Model
{
    protected $fillable = ['association_id', 'nombre', 'descripcion'];

    public function association(): BelongsTo
    {
        return $this->belongsTo(Association::class);
    }

    public function works(): BelongsToMany
    {
        return $this->belongsToMany(Work::class)->withPivot('orden')->orderByPivot('orden');
    }

    public function events(): HasMany
    {
        return $this->hasMany(Event::class);
    }
}
