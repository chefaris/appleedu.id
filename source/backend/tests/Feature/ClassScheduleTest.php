<?php

namespace Tests\Feature;

use App\Models\ClassGroup;
use App\Models\ClassSchedule;
use App\Models\Subject;
use App\Models\User;
use Database\Seeders\Phase04AcademicSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ClassScheduleTest extends TestCase
{
    use RefreshDatabase;

    public function test_admin_teacher_student_can_fetch_schedules(): void
    {
        $this->seed();
        $this->seed(Phase04AcademicSeeder::class);

        $admin = User::where('role', 'admin')->firstOrFail();
        $teacher = User::where('username', 'guru1')->firstOrFail();
        $student = User::where('username', 'siswa')->firstOrFail();
        $classGroup = ClassGroup::firstOrFail();
        $subject = Subject::firstOrFail();

        // Create a schedule
        ClassSchedule::create([
            'school_id' => $admin->school_id,
            'class_group_id' => $classGroup->id,
            'subject_id' => $subject->id,
            'teacher_id' => $teacher->id,
            'day_of_week' => 1,
            'start_time' => '08:00',
            'end_time' => '09:30',
            'room' => 'Lab Komputer 1',
        ]);

        $this->actingAs($admin)->getJson('/api/v1/schedules')->assertOk();
        $this->actingAs($teacher)->getJson('/api/v1/schedules')->assertOk();
        $this->actingAs($student)->getJson('/api/v1/schedules')->assertOk();
        $this->actingAs($admin)->getJson('/api/v1/schedules/options')->assertOk();
    }

    public function test_admin_can_create_schedule_and_prevent_conflicts(): void
    {
        $this->seed();
        $this->seed(Phase04AcademicSeeder::class);

        $admin = User::where('role', 'admin')->firstOrFail();
        $teacher = User::where('username', 'guru1')->firstOrFail();
        $classGroup = ClassGroup::firstOrFail();
        $subject = Subject::firstOrFail();

        $payload = [
            'class_group_id' => $classGroup->id,
            'subject_id' => $subject->id,
            'teacher_id' => $teacher->id,
            'day_of_week' => 1,
            'start_time' => '07:30',
            'end_time' => '09:00',
            'room' => 'R. 101',
        ];

        // 1. Admin creates schedule
        $res = $this->actingAs($admin)->postJson('/api/v1/schedules', $payload);
        $res->assertCreated();
        $res->assertJsonPath('data.room', 'R. 101');

        // 2. Attempt duplicate schedule for same teacher -> 422 Conflict
        $conflictPayload = [
            'class_group_id' => ClassGroup::skip(1)->first()?->id ?? $classGroup->id,
            'subject_id' => $subject->id,
            'teacher_id' => $teacher->id,
            'day_of_week' => 1,
            'start_time' => '08:00',
            'end_time' => '09:30',
            'room' => 'R. 102',
        ];

        $conflictRes = $this->actingAs($admin)->postJson('/api/v1/schedules', $conflictPayload);
        $conflictRes->assertStatus(422);
    }

    public function test_admin_can_bulk_import_schedules(): void
    {
        $this->seed();
        $this->seed(Phase04AcademicSeeder::class);

        $admin = User::where('role', 'admin')->firstOrFail();
        $teacher = User::where('username', 'guru1')->firstOrFail();
        $classGroup = ClassGroup::firstOrFail();
        $subject = Subject::firstOrFail();

        $payload = [
            'items' => [
                [
                    'class_group_name' => $classGroup->name,
                    'subject_name' => $subject->name,
                    'teacher_name' => $teacher->name,
                    'day_of_week' => 'Senin',
                    'start_time' => '07:15',
                    'end_time' => '08:45',
                    'room' => 'Lab Komputer 1',
                    'notes' => 'Sesi Impor 1',
                ],
                [
                    'class_group_name' => $classGroup->name,
                    'subject_name' => $subject->name,
                    'teacher_name' => $teacher->name,
                    'day_of_week' => 'Selasa',
                    'start_time' => '08:45',
                    'end_time' => '10:15',
                    'room' => 'Lab Komputer 2',
                    'notes' => 'Sesi Impor 2',
                ],
            ],
        ];

        $res = $this->actingAs($admin)->postJson('/api/v1/schedules/bulk-import', $payload);
        $res->assertOk();
        $res->assertJsonPath('imported_count', 2);
        $res->assertJsonPath('skipped_count', 0);
    }
}
