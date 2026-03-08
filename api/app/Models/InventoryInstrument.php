<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class InventoryInstrument extends Model
{
    use SoftDeletes;

    protected $table = 'inventory_instruments';

    protected $fillable = [
        'association_id',
        'instrument_type_id',
        'assigned_member_id',
        'name',
        'brand',
        'number',
        'serial_number',
        'description',
        'purchase_year',
        'assigned_custom_name',
        'custom_attributes',
    ];

    protected $casts = [
        'custom_attributes' => 'array',
        'purchase_year'     => 'integer',
        'deleted_at'        => 'datetime',
    ];

    public function association(): BelongsTo
    {
        return $this->belongsTo(Association::class);
    }

    public function instrumentType(): BelongsTo
    {
        return $this->belongsTo(Instrument::class, 'instrument_type_id');
    }

    public function assignedMember(): BelongsTo
    {
        return $this->belongsTo(Member::class, 'assigned_member_id');
    }

    public function files(): HasMany
    {
        return $this->hasMany(InventoryInstrumentFile::class)->orderBy('sort_order')->orderBy('id');
    }

    public function photos(): HasMany
    {
        return $this->hasMany(InventoryInstrumentFile::class)->where('type', 'photo')->orderBy('sort_order')->orderBy('id');
    }
}
