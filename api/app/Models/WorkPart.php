<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Particella: el PDF de un papel de una obra ("Trompeta 1ª"). */
class WorkPart extends Model
{
    public const DISK = 'local'; // privado: se descarga a través de la API

    protected $fillable = ['work_id', 'instrument_id', 'nombre', 'path', 'original_name', 'mime', 'size'];

    protected $casts = ['size' => 'integer'];

    public function work(): BelongsTo
    {
        return $this->belongsTo(Work::class);
    }

    public function instrument(): BelongsTo
    {
        return $this->belongsTo(Instrument::class);
    }
}
