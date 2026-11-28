<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class WhatsappBroadcastLog extends Model
{
    use HasFactory;

    protected $fillable = [
        'sender_id',
        'recipient_name',
        'recipient_phone',
        'recipient_role',
        'message_type',
        'message_body',
        'delivery_mode',
        'status',
        'reference_type',
        'reference_id',
    ];

    public function sender(): BelongsTo
    {
        return $this->belongsTo(User::class, 'sender_id');
    }
}
