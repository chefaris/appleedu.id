<?php

namespace Tests\Feature;

use App\Models\AcademicYear;
use App\Models\ClassGroup;
use App\Models\School;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PublicSchoolSummaryTest extends TestCase
{
    use RefreshDatabase;

    public function test_login_summary_reports_real_active_school_counts(): void
    {
        $school = School::query()->create([
            'name' => 'Sekolah Test',
            'code' => 'TEST-SUMMARY',
            'slug' => 'test-summary',
            'timezone' => 'Asia/Jakarta',
            'is_active' => true,
        ]);
        User::factory()->create(['school_id' => $school->id, 'role' => 'student', 'status' => 'active']);
        User::factory()->create(['school_id' => $school->id, 'role' => 'student', 'status' => 'inactive']);
        User::factory()->create(['school_id' => $school->id, 'role' => 'teacher', 'status' => 'active']);
        $year = AcademicYear::query()->create([
            'school_id' => $school->id,
            'name' => '2026/2027',
            'starts_on' => '2026-07-01',
            'ends_on' => '2027-06-30',
            'is_active' => true,
        ]);
        ClassGroup::query()->create([
            'school_id' => $school->id,
            'academic_year_id' => $year->id,
            'name' => 'X-A',
            'grade_level' => 10,
            'capacity' => 36,
            'is_active' => true,
        ]);
        ClassGroup::query()->create([
            'school_id' => $school->id,
            'academic_year_id' => $year->id,
            'name' => 'X-B',
            'grade_level' => 10,
            'capacity' => 36,
            'is_active' => false,
        ]);

        $this->getJson('/api/v1/public/school-summary')
            ->assertOk()
            ->assertJsonPath('data.active_students', 1)
            ->assertJsonPath('data.active_classes', 1)
            ->assertJsonPath('data.average_grade', null)
            ->assertJsonPath('data.activity_completion', null);
    }
}
