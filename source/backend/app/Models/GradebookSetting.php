<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class GradebookSetting extends Model
{
    use HasFactory;

    protected $fillable = [
        'classroom_id', 'assignment_weight', 'quiz_weight', 'passing_grade',
        'formative_weight', 'summative_weight', 'midterm_weight', 'final_exam_weight',
        'missing_as_zero', 'status', 'published_by', 'published_at',
    ];

    protected function casts(): array
    {
        return [
            'assignment_weight' => 'decimal:2',
            'quiz_weight' => 'decimal:2',
            'formative_weight' => 'decimal:2',
            'summative_weight' => 'decimal:2',
            'midterm_weight' => 'decimal:2',
            'final_exam_weight' => 'decimal:2',
            'passing_grade' => 'decimal:2',
            'missing_as_zero' => 'boolean',
            'published_at' => 'datetime',
        ];
    }

    public function classroom(): BelongsTo { return $this->belongsTo(Classroom::class); }
    public function publisher(): BelongsTo { return $this->belongsTo(User::class, 'published_by'); }
}
