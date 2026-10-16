<?php

namespace App\Console\Commands;

use App\Models\Assignment;
use App\Models\AssignmentAttachment;
use App\Models\AssignmentSubmission;
use App\Models\AcademicYear;
use App\Models\ClassEnrollment;
use App\Models\ClassGroup;
use App\Models\Classroom;
use App\Models\CourseSection;
use App\Models\LearningMaterial;
use App\Models\School;
use App\Models\Semester;
use App\Models\SubmissionFile;
use App\Models\Subject;
use App\Models\TeachingAssignment;
use App\Models\Tenant;
use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RuntimeException;

class SeedTenantDemoFiles extends Command
{
    protected $signature = 'tenants:seed-demo-files
        {domain : Exact tenant domain, for example pratama.demo.appleedu.id}';

    protected $description = 'Add idempotent demo files to one tenant classroom, assignment, and student submission';

    public function handle(): int
    {
        $domain = strtolower(trim((string) $this->argument('domain')));
        $tenant = Tenant::query()
            ->whereHas('domains', fn ($query) => $query->where('domain', $domain))
            ->first();

        if (! $tenant) {
            $this->error("Tenant domain [{$domain}] tidak ditemukan.");

            return self::FAILURE;
        }

        try {
            $result = $tenant->run(fn () => $this->seedFiles($tenant));
        } catch (RuntimeException $exception) {
            $this->error($exception->getMessage());

            return self::FAILURE;
        }

        $this->info("File dummy berhasil dipasang di tenant [{$domain}].");
        $this->line('Kelas: '.$result['classroom']);
        $this->line('Guru: '.$result['teacher']);
        $this->line('Murid: '.$result['student']);
        foreach ($result['new_accounts'] as $account) {
            $this->warn(sprintf(
                'Akun demo baru (%s): username=%s email=%s password sementara=%s',
                $account['role'],
                $account['username'],
                $account['email'],
                $account['password'],
            ));
        }
        $this->line('Materi: '.$result['material']);
        $this->line('Tugas: '.$result['assignment']);
        $this->line('Lampiran dan contoh jawaban murid dibuat atau diperbarui.');

        return self::SUCCESS;
    }

    private function seedFiles(Tenant $tenant): array
    {
        $school = School::query()->firstOrFail();
        $teacherAccount = $this->findOrCreateDemoUser(
            $school,
            'demo-guru-files',
            'guru.files.demo@appleedu.id',
            'Guru Uji Portal (DEMO)',
            'teacher',
            'Guru demo untuk menguji materi, tugas, dan file pada portal staging.',
        );
        $studentAccount = $this->findOrCreateDemoUser(
            $school,
            'demo-murid-files',
            'murid.files.demo@appleedu.id',
            'Murid Uji Portal (DEMO)',
            'student',
            'Murid demo untuk menguji materi, tugas, dan file pada portal staging.',
        );
        $teacher = $teacherAccount['user'];
        $student = $studentAccount['user'];

        $yearName = now()->month >= 7
            ? now()->year.'/'.(now()->year + 1)
            : (now()->year - 1).'/'.now()->year;
        $year = AcademicYear::query()->firstOrCreate(
            ['school_id' => $school->id, 'name' => $yearName],
            [
                'starts_on' => (now()->month >= 7 ? now()->year : now()->year - 1).'-07-01',
                'ends_on' => (now()->month >= 7 ? now()->year + 1 : now()->year).'-06-30',
                'is_active' => true,
            ],
        );
        $semester = Semester::query()->firstOrCreate(
            ['academic_year_id' => $year->id, 'number' => 1],
            [
                'school_id' => $school->id,
                'name' => 'Semester Uji Portal',
                'starts_on' => $year->starts_on,
                'ends_on' => $year->ends_on,
                'is_active' => true,
            ],
        );
        $subject = Subject::query()->firstOrCreate(
            ['school_id' => $school->id, 'code' => 'DEMOFILE'],
            [
                'name' => 'Pengujian File Portal (DEMO)',
                'category' => 'umum',
                'description' => 'Mata pelajaran khusus untuk pengujian portal staging.',
                'is_active' => true,
            ],
        );
        $classGroup = ClassGroup::query()->firstOrCreate(
            ['academic_year_id' => $year->id, 'name' => 'DEMO-FILE-PORTAL'],
            [
                'school_id' => $school->id,
                'homeroom_teacher_id' => $teacher->id,
                'grade_level' => 10,
                'capacity' => 36,
                'is_active' => true,
            ],
        );
        TeachingAssignment::query()->firstOrCreate(
            [
                'class_group_id' => $classGroup->id,
                'subject_id' => $subject->id,
                'teacher_id' => $teacher->id,
                'semester_id' => $semester->id,
            ],
            ['weekly_hours' => 2],
        );
        ClassEnrollment::query()->firstOrCreate(
            ['class_group_id' => $classGroup->id, 'student_id' => $student->id],
            ['enrolled_at' => now()->toDateString(), 'status' => 'active'],
        );

        $teachingAssignment = TeachingAssignment::query()
            ->where('class_group_id', $classGroup->id)
            ->where('subject_id', $subject->id)
            ->where('teacher_id', $teacher->id)
            ->where('semester_id', $semester->id)
            ->firstOrFail();
        $classroom = Classroom::query()->firstOrCreate(
            ['teaching_assignment_id' => $teachingAssignment->id],
            [
                'school_id' => $school->id,
                'created_by' => $teacher->id,
                'title' => 'Kelas Uji Portal (DEMO)',
                'code' => 'DEMO-FILE-PORTAL',
                'description' => 'Kelas khusus untuk menguji file pada portal admin, guru, dan murid.',
                'status' => 'published',
                'published_at' => now(),
            ],
        );
        if ($classroom->status !== 'published') {
            $classroom->update(['status' => 'published', 'published_at' => now()]);
        }

        $section = CourseSection::query()
            ->where('classroom_id', $classroom->id)
            ->where('title', 'Dokumen Uji Portal (DEMO)')
            ->first();

        if (! $section) {
            $section = new CourseSection([
                'classroom_id' => $classroom->id,
                'title' => 'Dokumen Uji Portal (DEMO)',
                'description' => 'Konten uji untuk admin, guru, dan murid. Bukan materi resmi sekolah.',
                'position' => ((int) CourseSection::query()->where('classroom_id', $classroom->id)->max('position')) + 1,
                'is_published' => true,
            ]);
            $section->save();
        } else {
            $section->update(['is_published' => true]);
        }

        $basePath = 'demo-files/portal-check/'.Str::slug($tenant->id);
        $materialPath = "{$basePath}/materi-demo.txt";
        $assignmentPath = "{$basePath}/lampiran-tugas-demo.txt";
        $submissionPath = "{$basePath}/jawaban-murid-demo.txt";
        $fixtureDirectory = database_path('seeders/fixtures');

        foreach ([
            $materialPath => 'portal-material-demo.txt',
            $assignmentPath => 'portal-assignment-demo.txt',
            $submissionPath => 'portal-submission-demo.txt',
        ] as $path => $fixture) {
            $contents = file_get_contents($fixtureDirectory.DIRECTORY_SEPARATOR.$fixture);
            if ($contents === false || ! Storage::disk('public')->put($path, $contents)) {
                throw new RuntimeException("File dummy [{$fixture}] tidak dapat disimpan.");
            }
        }

        $material = LearningMaterial::query()->updateOrCreate(
            ['course_section_id' => $section->id, 'position' => 1],
            [
                'title' => 'File Materi Uji Portal (DEMO)',
                'type' => 'file',
                'summary' => 'File dummy untuk menguji buka dan unduh materi pada portal murid dan admin.',
                'content' => null,
                'external_url' => null,
                'file_path' => $materialPath,
                'original_name' => 'materi-demo.txt',
                'mime_type' => 'text/plain',
                'file_size' => Storage::disk('public')->size($materialPath),
                'duration_minutes' => 5,
                'is_preview' => true,
                'is_published' => true,
                'published_at' => now(),
            ],
        );

        $assignment = Assignment::query()->updateOrCreate(
            ['classroom_id' => $classroom->id, 'title' => 'Tugas Uji Lampiran Portal (DEMO)'],
            [
                'created_by' => $teacher->id,
                'instructions' => 'Unduh lampiran demo, baca isinya, lalu unggah file jawaban latihan. Data ini hanya untuk pengujian portal.',
                'opens_at' => now()->subMinute(),
                'due_at' => now()->addDays(7),
                'max_score' => 100,
                'allow_text' => true,
                'allow_link' => true,
                'allow_file' => true,
                'allow_resubmit' => true,
                'max_file_mb' => 20,
                'status' => 'published',
                'published_at' => now(),
            ],
        );

        AssignmentAttachment::query()->updateOrCreate(
            ['assignment_id' => $assignment->id, 'original_name' => 'lampiran-tugas-demo.txt'],
            [
                'file_path' => $assignmentPath,
                'mime_type' => 'text/plain',
                'file_size' => Storage::disk('public')->size($assignmentPath),
            ],
        );

        $submission = AssignmentSubmission::query()->updateOrCreate(
            ['assignment_id' => $assignment->id, 'student_id' => $student->id],
            [
                'status' => 'submitted',
                'text_answer' => 'Jawaban contoh untuk menguji alur peninjauan guru. Ini bukan hasil kerja murid sebenarnya.',
                'link_url' => null,
                'submitted_at' => now(),
                'is_late' => false,
                'attempt_no' => 1,
                'score' => null,
                'feedback' => null,
                'graded_by' => null,
                'graded_at' => null,
                'returned_at' => null,
            ],
        );

        SubmissionFile::query()->updateOrCreate(
            ['submission_id' => $submission->id, 'original_name' => 'jawaban-murid-demo.txt'],
            [
                'file_path' => $submissionPath,
                'mime_type' => 'text/plain',
                'file_size' => Storage::disk('public')->size($submissionPath),
            ],
        );

        return [
            'classroom' => $classroom->title,
            'teacher' => $teacher->username,
            'student' => $student->username,
            'new_accounts' => array_values(array_filter([
                $teacherAccount['new'] ? [
                    'role' => 'guru',
                    'username' => $teacher->username,
                    'email' => $teacher->email,
                    'password' => $teacherAccount['password'],
                ] : null,
                $studentAccount['new'] ? [
                    'role' => 'murid',
                    'username' => $student->username,
                    'email' => $student->email,
                    'password' => $studentAccount['password'],
                ] : null,
            ])),
            'material' => $material->title,
            'assignment' => $assignment->title,
        ];
    }

    private function findOrCreateDemoUser(
        School $school,
        string $username,
        string $email,
        string $name,
        string $role,
        string $subtitle,
    ): array {
        $user = User::query()
            ->where('school_id', $school->id)
            ->where(function ($query) use ($username, $email) {
                $query->where('username', $username)->orWhere('email', $email);
            })
            ->first();

        if ($user) {
            if ($user->role !== $role || (int) $user->school_id !== (int) $school->id) {
                throw new RuntimeException("Akun demo [{$username}] sudah digunakan oleh akun yang bukan {$role} pada sekolah ini.");
            }

            return ['user' => $user, 'new' => false, 'password' => null];
        }

        $password = Str::random(40);
        $user = User::query()->create([
            'school_id' => $school->id,
            'name' => $name,
            'username' => $username,
            'email' => $email,
            'password' => $password,
            'role' => $role,
            'status' => 'active',
            'subtitle' => $subtitle,
            'email_verified_at' => now(),
        ]);

        return ['user' => $user, 'new' => true, 'password' => $password];
    }
}
