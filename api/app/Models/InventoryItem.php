<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class InventoryItem extends Model
{
    use SoftDeletes;

    protected $table = 'inventory_items';

    protected $fillable = [
        'association_id',
        'category_id',
        'name',
        'brand',
        'description',
        'quantity',
        'serial_number',
        'purchase_year',
        'custom_attributes',
    ];

    protected $casts = [
        'custom_attributes' => 'array',
        'quantity'          => 'integer',
        'purchase_year'     => 'integer',
        'deleted_at'        => 'datetime',
    ];

    public function association(): BelongsTo
    {
        return $this->belongsTo(Association::class);
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(InventoryCategory::class, 'category_id');
    }

    public function files(): HasMany
    {
        return $this->hasMany(InventoryItemFile::class)->orderBy('sort_order')->orderBy('id');
    }

    public function photos(): HasMany
    {
        return $this->hasMany(InventoryItemFile::class)->where('type', 'photo')->orderBy('sort_order')->orderBy('id');
    }
}
