<?php

namespace Tests\Feature;

use App\Models\School;
use App\Models\AcademicYear;
use App\Models\AttendanceSession;
use App\Models\Assignment;
use App\Models\ClassGroup;
use App\Models\ClassEnrollment;
use App\Models\Classroom;
use App\Models\QuestionBankItem;
use App\Models\Quiz;
use App\Models\QuizQuestion;
use App\Models\Semester;
use App\Models\Subject;
use App\Models\TeachingAssignment;
use App\Models\User;
use App\Models\UserNotification;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class NotificationTest extends TestCase
{
    use RefreshDatabase;

    public function test_each_tenant_role_can_read_only_its_own_notifications(): void
    {
        $school = School::query()->create([
            'name' => 'Sekolah Notifikasi',
            'code' => 'NOTIF-001',
            'slug' => 'sekolah-notifikasi',
            'timezone' => 'Asia/Jakarta',
            'is_active' => true,
        ]);

        foreach (['admin', 'student', 'teacher'] as $role) {
            $user = User::factory()->create([
                'school_id' => $school->id,
                'role' => $role,
                'status' => 'active',
            ]);
            UserNotification::query()->create([
                'user_id' => $user->id,
                'type' => 'announcement',
                'title' => 'Notifikasi '.$role,
            ]);

            $this->actingAs($user)
                ->getJson('/api/v1/notifications')
                ->assertOk()
                ->assertJsonPath('meta.unread_count', 1)
                ->assertJsonPath('data.0.title', 'Notifikasi '.$role);
        }
    }

    public function test_notification_read_actions_are_scoped_to_the_authenticated_user(): void
    {
        $school = School::query()->create([
            'name' => 'Sekolah Notifikasi',
            'code' => 'NOTIF-002',
            'slug' => 'sekolah-notifikasi-2',
            'timezone' => 'Asia/Jakarta',
            'is_active' => true,
        ]);
        $user = User::factory()->create(['school_id' => $school->id, 'role' => 'student']);
        $otherUser = User::factory()->create(['school_id' => $school->id, 'role' => 'teacher']);
        $notification = UserNotification::query()->create([
            'user_id' => $otherUser->id,
            'type' => 'discussion',
            'title' => 'Notifikasi privat',
        ]);

        $this->actingAs($user)
            ->postJson('/api/v1/notifications/'.$notification->id.'/read')
            ->assertNotFound();

        $this->assertNull($notification->fresh()->read_at);
    }

    public function test_created_student_and_teacher_accounts_notify_school_admins(): void
    {
        $school = School::query()->create([
            'name' => 'Sekolah Notifikasi',
            'code' => 'NOTIF-003',
            'slug' => 'sekolah-notifikasi-3',
            'timezone' => 'Asia/Jakarta',
            'is_active' => true,
        ]);
        $admin = User::factory()->create([
            'school_id' => $school->id,
            'role' => 'admin',
            'status' => 'active',
        ]);

        $this->actingAs($admin)
            ->postJson('/api/v1/admin/academic/students', [
                'name' => 'Siswa Baru',
                'username' => 'siswa-baru',
                'email' => 'siswa-baru@notifikasi.test',
                'password' => 'strong-password-123',
                'nis' => 'NIS-NOTIF-001',
            ])
            ->assertCreated();

        $this->postJson('/api/v1/admin/academic/teachers', [
            'name' => 'Guru Baru',
            'username' => 'guru-baru',
            'email' => 'guru-baru@notifikasi.test',
            'password' => 'strong-password-123',
            'employee_no' => 'GTK-NOTIF-001',
        ])->assertCreated();

        $this->getJson('/api/v1/notifications')
            ->assertOk()
            ->assertJsonPath('meta.unread_count', 2)
            ->assertJsonFragment(['title' => 'Siswa baru: Siswa Baru'])
            ->assertJsonFragment(['title' => 'Guru baru: Guru Baru']);
    }

    public function test_active_class_enrollment_notifies_its_homeroom_teacher_only_once(): void
    {
        $school = School::query()->create([
            'name' => 'Sekolah Notifikasi',
            'code' => 'NOTIF-004',
            'slug' => 'sekolah-notifikasi-4',
            'timezone' => 'Asia/Jakarta',
            'is_active' => true,
        ]);
        $admin = User::factory()->create([
            'school_id' => $school->id,
            'role' => 'admin',
            'status' => 'active',
        ]);
        $teacher = User::factory()->create([
            'school_id' => $school->id,
            'role' => 'teacher',
            'status' => 'active',
        ]);
        $student = User::factory()->create([
            'school_id' => $school->id,
            'role' => 'student',
            'status' => 'active',
        ]);
        $year = AcademicYear::query()->create([
            'school_id' => $school->id,
            'name' => '2026/2027',
            'starts_on' => '2026-07-01',
            'ends_on' => '2027-06-30',
            'is_active' => true,
        ]);
        $classGroup = ClassGroup::query()->create([
            'school_id' => $school->id,
            'academic_year_id' => $year->id,
            'homeroom_teacher_id' => $teacher->id,
            'name' => 'X-A',
            'grade_level' => 10,
            'capacity' => 36,
            'is_active' => true,
        ]);

        $this->actingAs($admin)
            ->postJson('/api/v1/admin/academic/enrollments', [
                'class_group_id' => $classGroup->id,
                'student_id' => $student->id,
            ])
            ->assertCreated();

        $this->postJson('/api/v1/admin/academic/enrollments', [
            'class_group_id' => $classGroup->id,
            'student_id' => $student->id,
        ])->assertCreated();

        $this->actingAs($teacher)
            ->getJson('/api/v1/notifications')
            ->assertOk()
            ->assertJsonPath('meta.unread_count', 1)
            ->assertJsonPath('data.0.title', 'Siswa baru di X-A');

        $this->assertDatabaseCount('user_notifications', 1);
    }

    public function test_student_attendance_check_in_notifies_the_class_teacher(): void
    {
        $school = School::query()->create([
            'name' => 'Sekolah Notifikasi',
            'code' => 'NOTIF-005',
            'slug' => 'sekolah-notifikasi-5',
            'timezone' => 'Asia/Jakarta',
            'is_active' => true,
        ]);
        $teacher = User::factory()->create([
            'school_id' => $school->id,
            'role' => 'teacher',
            'status' => 'active',
        ]);
        $student = User::factory()->create([
            'school_id' => $school->id,
            'role' => 'student',
            'status' => 'active',
        ]);
        $year = AcademicYear::query()->create([
            'school_id' => $school->id,
            'name' => '2026/2027',
            'starts_on' => '2026-07-01',
            'ends_on' => '2027-06-30',
            'is_active' => true,
        ]);
        $semester = Semester::query()->create([
            'school_id' => $school->id,
            'academic_year_id' => $year->id,
            'name' => 'Semester 1',
            'number' => 1,
            'starts_on' => '2026-07-01',
            'ends_on' => '2026-12-31',
            'is_active' => true,
        ]);
        $classGroup = ClassGroup::query()->create([
            'school_id' => $school->id,
            'academic_year_id' => $year->id,
            'homeroom_teacher_id' => $teacher->id,
            'name' => 'X-A',
            'grade_level' => 10,
            'capacity' => 36,
            'is_active' => true,
        ]);
        $subject = Subject::query()->create([
            'school_id' => $school->id,
            'code' => 'MAT',
            'name' => 'Matematika',
            'category' => 'general',
            'is_active' => true,
        ]);
        $assignment = TeachingAssignment::query()->create([
            'class_group_id' => $classGroup->id,
            'subject_id' => $subject->id,
            'teacher_id' => $teacher->id,
            'semester_id' => $semester->id,
            'weekly_hours' => 2,
        ]);
        $classroom = Classroom::query()->create([
            'school_id' => $school->id,
            'teaching_assignment_id' => $assignment->id,
            'created_by' => $teacher->id,
            'title' => 'Matematika X-A',
            'status' => 'published',
        ]);
        ClassEnrollment::query()->create([
            'class_group_id' => $classGroup->id,
            'student_id' => $student->id,
            'status' => 'active',
        ]);
        $session = AttendanceSession::query()->create([
            'school_id' => $school->id,
            'classroom_id' => $classroom->id,
            'created_by' => $teacher->id,
            'title' => 'Absensi Matematika',
            'opens_at' => now()->subMinute(),
            'closes_at' => now()->addHour(),
            'status' => 'open',
            'qr_secret' => 'test-secret',
        ]);

        $this->actingAs($student)
            ->postJson('/api/v1/student/attendance/sessions/'.$session->id.'/check-in')
            ->assertOk();

        $today = now()->toDateString();
        $this->getJson('/api/v1/student/attendance/history?from_date='.$today.'&to_date='.$today)
            ->assertOk()
            ->assertJsonCount(1, 'data');
        $this->getJson('/api/v1/student/attendance/history?from_date='.now()->addDay()->toDateString())
            ->assertOk()
            ->assertJsonCount(0, 'data');
        $this->getJson('/api/v1/student/attendance/history?from_date='.now()->addDay()->toDateString().'&to_date='.$today)
            ->assertUnprocessable();

        $this->actingAs($teacher)
            ->getJson('/api/v1/notifications')
            ->assertOk()
            ->assertJsonPath('meta.unread_count', 1)
            ->assertJsonPath('data.0.title', 'Check-in siswa: '.$student->name);
    }

    public function test_publishing_assignments_and_quizzes_notifies_class_students_once(): void
    {
        $school = School::query()->create([
            'name' => 'Sekolah Notifikasi',
            'code' => 'NOTIF-006',
            'slug' => 'sekolah-notifikasi-6',
            'timezone' => 'Asia/Jakarta',
            'is_active' => true,
        ]);
        $teacher = User::factory()->create(['school_id' => $school->id, 'role' => 'teacher', 'status' => 'active']);
        $student = User::factory()->create(['school_id' => $school->id, 'role' => 'student', 'status' => 'active']);
        $unrelatedStudent = User::factory()->create(['school_id' => $school->id, 'role' => 'student', 'status' => 'active']);
        $year = AcademicYear::query()->create([
            'school_id' => $school->id,
            'name' => '2026/2027',
            'starts_on' => '2026-07-01',
            'ends_on' => '2027-06-30',
            'is_active' => true,
        ]);
        $semester = Semester::query()->create([
            'school_id' => $school->id,
            'academic_year_id' => $year->id,
            'name' => 'Semester 1',
            'number' => 1,
            'starts_on' => '2026-07-01',
            'ends_on' => '2026-12-31',
            'is_active' => true,
        ]);
        $classGroup = ClassGroup::query()->create([
            'school_id' => $school->id,
            'academic_year_id' => $year->id,
            'name' => 'X-A',
            'grade_level' => 10,
            'capacity' => 36,
            'is_active' => true,
        ]);
        $subject = Subject::query()->create([
            'school_id' => $school->id,
            'code' => 'MAT',
            'name' => 'Matematika',
            'category' => 'general',
            'is_active' => true,
        ]);
        $teachingAssignment = TeachingAssignment::query()->create([
            'class_group_id' => $classGroup->id,
            'subject_id' => $subject->id,
            'teacher_id' => $teacher->id,
            'semester_id' => $semester->id,
            'weekly_hours' => 2,
        ]);
        $classroom = Classroom::query()->create([
            'school_id' => $school->id,
            'teaching_assignment_id' => $teachingAssignment->id,
            'created_by' => $teacher->id,
            'title' => 'Matematika X-A',
            'status' => 'published',
        ]);
        ClassEnrollment::query()->create([
            'class_group_id' => $classGroup->id,
            'student_id' => $student->id,
            'status' => 'active',
        ]);
        $assignment = Assignment::query()->create([
            'classroom_id' => $classroom->id,
            'created_by' => $teacher->id,
            'title' => 'Tugas Persamaan',
            'allow_text' => true,
            'status' => 'draft',
        ]);
        $quiz = Quiz::query()->create([
            'classroom_id' => $classroom->id,
            'created_by' => $teacher->id,
            'title' => 'Kuis Persamaan',
            'status' => 'draft',
        ]);
        $question = QuestionBankItem::query()->create([
            'school_id' => $school->id,
            'subject_id' => $subject->id,
            'created_by' => $teacher->id,
            'type' => 'multiple_choice',
            'question' => 'Berapakah 1 + 1?',
            'default_points' => 10,
            'is_active' => true,
        ]);
        QuizQuestion::query()->create([
            'quiz_id' => $quiz->id,
            'question_bank_item_id' => $question->id,
            'points' => 10,
            'position' => 1,
        ]);

        $this->actingAs($teacher)
            ->postJson('/api/v1/teacher/assignments/'.$assignment->id.'/publish', ['published' => true])
            ->assertOk();
        $this->postJson('/api/v1/teacher/assignments/'.$assignment->id.'/publish', ['published' => true])
            ->assertOk();
        $this->postJson('/api/v1/teacher/quizzes/'.$quiz->id.'/publish', ['published' => true])
            ->assertOk();
        $this->postJson('/api/v1/teacher/quizzes/'.$quiz->id.'/publish', ['published' => true])
            ->assertOk();

        $this->actingAs($student)
            ->getJson('/api/v1/notifications')
            ->assertOk()
            ->assertJsonPath('meta.unread_count', 2)
            ->assertJsonFragment(['title' => 'Tugas baru: Tugas Persamaan', 'action_url' => '/assignments/'.$assignment->id])
            ->assertJsonFragment(['title' => 'Kuis baru: Kuis Persamaan', 'action_url' => '/quiz/'.$quiz->id]);

        $this->assertSame(2, UserNotification::query()->where('user_id', $student->id)->count());
        $this->assertSame(0, UserNotification::query()->where('user_id', $unrelatedStudent->id)->count());
    }
}
