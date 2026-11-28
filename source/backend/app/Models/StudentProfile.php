<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
class StudentProfile extends Model
{
    use HasFactory;
    protected $fillable=['user_id','nis','nisn','gender','birth_place','birth_date','phone','parent_name','parent_phone','xp_points','level','streak_days','badges'];
    protected function casts(): array { return ['birth_date'=>'date','xp_points'=>'integer','level'=>'integer','streak_days'=>'integer','badges'=>'array']; }
    public function user(): BelongsTo { return $this->belongsTo(User::class); }
}
