<?php

namespace Tests\Feature;

use App\Models\StudentProfile;
use App\Models\User;
use Database\Seeders\Phase04AcademicSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ParentPortalTest extends TestCase
{
    use RefreshDatabase;

    public function test_parent_can_verify_and_access_student_overview(): void
    {
        $this->seed();
        $this->seed(Phase04AcademicSeeder::class);

        $student = User::where('username', 'siswa')->firstOrFail();
        $profile = StudentProfile::where('user_id', $student->id)->firstOrFail();
        $profile->update([
            'birth_date' => '2008-05-15',
            'parent_name' => 'Bpk. Hendra Pratama',
        ]);

        // 1. Verify with wrong date -> 422
        $this->postJson('/api/v1/parent/verify', [
            'identifier' => $profile->nisn ?? $profile->nis,
            'birth_date' => '2005-01-01',
        ])->assertStatus(422);

        // 2. Verify with correct NISN and date -> 200 with token
        $res = $this->postJson('/api/v1/parent/verify', [
            'identifier' => $profile->nisn ?? $profile->nis,
            'birth_date' => '2008-05-15',
        ]);
        $res->assertOk();
        $res->assertJsonStructure(['token', 'student']);

        $token = $res->json('token');

        // 3. Access parent overview with token
        $overviewRes = $this->withHeader('Authorization', "Bearer {$token}")
            ->getJson('/api/v1/parent/overview');

        $overviewRes->assertOk();
        $overviewRes->assertJsonStructure([
            'student',
            'attendance',
            'assignments',
            'quizzes',
            'schedules',
            'school',
        ]);
    }
}
