<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

class Instrument extends Model
{
    protected $fillable = ['name', 'family'];

    public function members(): BelongsToMany
    {
        return $this->belongsToMany(Member::class, 'member_instrument')
            ->withPivot('is_primary')
            ->withTimestamps();
    }
}
