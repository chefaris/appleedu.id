<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class TenantInvoice extends Model
{
    protected $fillable = [
        'invoice_number',
        'tenant_id',
        'plan_id',
        'title',
        'amount',
        'status',
        'period_start',
        'period_end',
        'due_date',
        'paid_at',
        'payment_method',
        'notes',
        'items',
    ];

    protected $casts = [
        'amount' => 'float',
        'period_start' => 'date:Y-m-d',
        'period_end' => 'date:Y-m-d',
        'due_date' => 'date:Y-m-d',
        'paid_at' => 'datetime',
        'items' => 'array',
    ];

    public function tenant(): BelongsTo
    {
        return $this->belongsTo(Tenant::class, 'tenant_id');
    }

    public function plan(): BelongsTo
    {
        return $this->belongsTo(SubscriptionPlan::class, 'plan_id');
    }
}
