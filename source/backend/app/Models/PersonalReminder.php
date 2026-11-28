<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PersonalReminder extends Model
{
    use HasFactory;

    protected $fillable = [
        'user_id',
        'title',
        'description',
        'reminder_date',
        'reminder_time',
        'color',
        'is_completed',
        'is_global',
        'audience',
        'creator_role',
    ];

    protected $casts = [
        'reminder_date' => 'date:Y-m-d',
        'is_completed' => 'boolean',
        'is_global' => 'boolean',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
