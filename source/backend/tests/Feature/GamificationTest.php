<?php

namespace Tests\Feature;

use App\Models\StudentProfile;
use App\Models\User;
use Database\Seeders\Phase04AcademicSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class GamificationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
        $this->seed(Phase04AcademicSeeder::class);
    }

    public function test_student_can_fetch_gamification_overview(): void
    {
        $student = User::where('role', 'student')->firstOrFail();

        $response = $this->actingAs($student)->getJson('/api/v1/gamification/overview');

        $response->assertStatus(200)
            ->assertJsonStructure([
                'student' => ['id', 'name'],
                'xp_points',
                'level',
                'level_title',
                'level_icon',
                'level_progress' => ['level', 'title', 'progress_percent'],
                'streak_days',
                'badges',
                'unlocked_badges_count',
                'recent_logs',
            ]);
    }

    public function test_student_can_fetch_leaderboard(): void
    {
        $student = User::where('role', 'student')->firstOrFail();

        $response = $this->actingAs($student)->getJson('/api/v1/gamification/leaderboard');

        $response->assertStatus(200)
            ->assertJsonStructure([
                'leaderboard' => [
                    '*' => ['rank', 'student_id', 'name', 'xp_points', 'level', 'level_title', 'badges_count'],
                ],
            ]);
    }

    public function test_teacher_can_award_xp_to_student(): void
    {
        $teacher = User::where('role', 'teacher')->firstOrFail();
        $student = User::where('role', 'student')->firstOrFail();

        $response = $this->actingAs($teacher)->postJson('/api/v1/gamification/award', [
            'student_id' => $student->id,
            'points' => 50,
            'title' => 'Keaktifan Diskusi Kelas',
        ]);

        $response->assertStatus(200)
            ->assertJsonPath('data.awarded_points', 50);
    }
}
