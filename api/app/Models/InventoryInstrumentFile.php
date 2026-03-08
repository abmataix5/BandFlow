<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class InventoryInstrumentFile extends Model
{
    protected $table = 'inventory_instrument_files';

    protected $fillable = [
        'inventory_instrument_id',
        'type',
        'path',
        'original_name',
        'size',
        'mime_type',
        'sort_order',
    ];

    protected $casts = [
        'size'       => 'integer',
        'sort_order' => 'integer',
    ];

    public function instrument(): BelongsTo
    {
        return $this->belongsTo(InventoryInstrument::class, 'inventory_instrument_id');
    }

    public function getUrlAttribute(): string
    {
        return '/storage/' . $this->path;
    }
}
