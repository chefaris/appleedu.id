<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\Assignment;
use App\Models\Classroom;
use App\Models\SubmissionFile;
use Database\Seeders\Phase04AcademicSeeder;
use Database\Seeders\Phase06AssignmentSeeder;
use Database\Seeders\Phase05DigitalClassroomSeeder;
use Database\Seeders\Phase07QuizSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class DigitalClassroomTest extends TestCase
{
    use RefreshDatabase;

    public function test_teacher_and_student_can_access_their_digital_classroom_endpoints(): void
    {
        $this->seed();
        $this->seed(Phase04AcademicSeeder::class);
        $this->seed(Phase05DigitalClassroomSeeder::class);
        $this->seed(Phase07QuizSeeder::class);

        $teacher = User::where('username', 'guru1')->firstOrFail();
        $student = User::where('username', 'siswa')->firstOrFail();

        $this->actingAs($teacher)->getJson('/api/v1/teacher/classrooms')->assertOk();
        $this->actingAs($student)->getJson('/api/v1/student/classrooms')->assertOk();
        $this->getJson('/api/v1/student/quizzes')->assertOk()->assertJsonPath('data.0.has_completed_attempt', true);
        $this->actingAs($student)->getJson('/api/v1/teacher/classrooms')->assertForbidden();
    }

    public function test_teacher_can_open_a_file_uploaded_with_a_student_submission(): void
    {
        $this->seed();
        $this->seed(Phase04AcademicSeeder::class);
        $this->seed(Phase05DigitalClassroomSeeder::class);
        $this->seed(Phase06AssignmentSeeder::class);

        Storage::fake('public');
        $teacher = User::where('username', 'guru1')->firstOrFail();
        $student = User::where('username', 'siswa')->firstOrFail();
        $classroom = Classroom::query()
            ->where('created_by', $teacher->id)
            ->whereHas('teachingAssignment.classGroup', fn ($query) => $query->where('name', 'XI PPLG 1'))
            ->firstOrFail();
        $assignment = Assignment::query()->create([
            'classroom_id' => $classroom->id,
            'created_by' => $teacher->id,
            'title' => 'Unggah untuk uji akses guru',
            'instructions' => 'Lampirkan file.',
            'allow_text' => false,
            'allow_link' => false,
            'allow_file' => true,
            'allow_resubmit' => true,
            'max_file_mb' => 5,
            'status' => 'published',
            'published_at' => now(),
        ]);

        $submissionResponse = $this->actingAs($student)->post('/api/v1/student/assignments/'.$assignment->id.'/submission', [
            'action' => 'submit',
            'files' => [UploadedFile::fake()->createWithContent('jawaban.txt', 'Isi jawaban uji')],
        ]);
        $submissionResponse->assertOk()->assertJsonPath('data.files.0.original_name', 'jawaban.txt');

        $file = SubmissionFile::query()->where('original_name', 'jawaban.txt')->firstOrFail();
        Storage::disk('public')->assertExists($file->file_path);
        $this->assertSame('Isi jawaban uji', Storage::disk('public')->get($file->file_path));
        $fileResponse = $this->actingAs($teacher)
            ->get('/api/v1/assignment-files/submission/'.$file->id)
            ->assertOk();
        $this->assertStringStartsWith('inline;', (string) $fileResponse->headers->get('content-disposition'));
    }
}
