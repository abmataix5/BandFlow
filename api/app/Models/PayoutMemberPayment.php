<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** Marca que a un músico ya se le ha entregado su parte de una paga. */
class PayoutMemberPayment extends Model
{
    protected $fillable = ['payout_id', 'member_id', 'pagado_at'];

    protected $casts = ['pagado_at' => 'datetime'];
}
