<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class InventoryItemFile extends Model
{
    protected $table = 'inventory_item_files';

    protected $fillable = [
        'inventory_item_id',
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

    public function item(): BelongsTo
    {
        return $this->belongsTo(InventoryItem::class, 'inventory_item_id');
    }

    public function getUrlAttribute(): string
    {
        return '/storage/' . $this->path;
    }
}
