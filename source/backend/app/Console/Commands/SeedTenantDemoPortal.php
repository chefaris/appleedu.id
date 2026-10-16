<?php

namespace App\Console\Commands;

use App\Models\AcademicYear;
use App\Models\Announcement;
use App\Models\Assignment;
use App\Models\AssignmentSubmission;
use App\Models\AttendanceRecord;
use App\Models\AttendanceSession;
use App\Models\ClassEnrollment;
use App\Models\ClassGroup;
use App\Models\Classroom;
use App\Models\CourseSection;
use App\Models\FinalGradeRecord;
use App\Models\GradebookSetting;
use App\Models\LearningMaterial;
use App\Models\Major;
use App\Models\QuestionBankItem;
use App\Models\Quiz;
use App\Models\QuizAnswer;
use App\Models\QuizAttempt;
use App\Models\QuizQuestion;
use App\Models\RubricCriterion;
use App\Models\RubricScore;
use App\Models\School;
use App\Models\Semester;
use App\Models\StudentProfile;
use App\Models\Subject;
use App\Models\TeacherProfile;
use App\Models\TeachingAssignment;
use App\Models\Tenant;
use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use RuntimeException;

class SeedTenantDemoPortal extends Command
{
    protected $signature = 'tenants:seed-demo-portal
        {domain : Exact tenant domain, for example pratama.demo.appleedu.id}';

    protected $description = 'Populate one tenant with idempotent demo academic masters and teacher portal activity';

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
            $result = $tenant->run(fn () => DB::transaction(fn () => $this->seedPortalData()));
        } catch (RuntimeException $exception) {
            $this->error($exception->getMessage());

            return self::FAILURE;
        }

        $this->info("Data demo portal berhasil disiapkan pada tenant [{$domain}].");
        $this->line('Guru: '.$result['teacher']);
        $this->line('Kelas: '.$result['classes']);
        $this->line('Murid aktif: '.$result['students']);
        $this->line('Mata pelajaran: '.$result['subjects']);
        $this->line('Kelas digital: '.$result['classrooms']);
        $this->line('Tugas, kuis, absensi, dan penilaian: berhasil dibuat atau diperbarui.');

        foreach ($result['new_accounts'] as $account) {
            $this->warn(sprintf(
                'Akun demo baru (murid): username=%s email=%s password sementara=%s',
                $account['username'],
                $account['email'],
                $account['password'],
            ));
        }

        return self::SUCCESS;
    }

    private function seedPortalData(): array
    {
        $school = School::query()->firstOrFail();
        $teacher = User::query()
            ->where('school_id', $school->id)
            ->where('username', 'demo-guru-files')
            ->where('role', 'teacher')
            ->first();

        if (! $teacher) {
            throw new RuntimeException('Akun demo guru belum ada. Jalankan tenants:seed-demo-files untuk tenant ini terlebih dahulu.');
        }
        if ($teacher->status !== 'active') {
            throw new RuntimeException('Akun demo guru harus berstatus aktif sebelum data portal dapat disiapkan.');
        }

        $baseStudent = User::query()
            ->where('school_id', $school->id)
            ->where('username', 'demo-murid-files')
            ->where('role', 'student')
            ->first();

        if (! $baseStudent) {
            throw new RuntimeException('Akun demo murid belum ada. Jalankan tenants:seed-demo-files untuk tenant ini terlebih dahulu.');
        }

        TeacherProfile::query()->updateOrCreate(
            ['user_id' => $teacher->id],
            [
                'employee_no' => 'DEMO-GTK-FILES',
                'expertise' => 'Pengelolaan kelas dan pembelajaran digital (DEMO)',
                'is_homeroom_eligible' => true,
            ],
        );

        $students = [$baseStudent];
        $newAccounts = [];
        foreach (range(1, 5) as $number) {
            $username = 'demo-siswa-'.str_pad((string) $number, 2, '0', STR_PAD_LEFT);
            $email = $username.'@appleedu.id';
            $user = User::query()
                ->where('school_id', $school->id)
                ->where(fn ($query) => $query->where('username', $username)->orWhere('email', $email))
                ->first();

            if ($user) {
                if (
                    $user->role !== 'student'
                    || $user->username !== $username
                    || $user->email !== $email
                    || $user->status !== 'active'
                ) {
                    throw new RuntimeException("Akun demo [{$username}] sudah digunakan oleh pengguna yang bukan murid.");
                }
                $password = null;
            } else {
                $password = Str::random(40);
                $user = User::query()->create([
                    'school_id' => $school->id,
                    'name' => 'Murid Demo '.str_pad((string) $number, 2, '0', STR_PAD_LEFT),
                    'username' => $username,
                    'email' => $email,
                    'password' => $password,
                    'role' => 'student',
                    'status' => 'active',
                    'subtitle' => 'Peserta didik untuk pengujian portal (DEMO)',
                    'email_verified_at' => now(),
                ]);
                $newAccounts[] = ['username' => $username, 'email' => $email, 'password' => $password];
            }

            $students[] = $user;
            StudentProfile::query()->updateOrCreate(
                ['user_id' => $user->id],
                [
                    'nis' => 'DEMO-NIS-'.str_pad((string) $number, 3, '0', STR_PAD_LEFT),
                    'nisn' => 'DEMO-NISN-'.str_pad((string) $number, 3, '0', STR_PAD_LEFT),
                    'gender' => $number % 2 === 0 ? 'P' : 'L',
                    'birth_place' => 'Muara Sabak',
                    'birth_date' => now()->subYears(15 + ($number % 3))->toDateString(),
                    'parent_name' => 'Orang Tua Murid Demo '.str_pad((string) $number, 2, '0', STR_PAD_LEFT),
                    'parent_phone' => '080000000'.str_pad((string) $number, 2, '0', STR_PAD_LEFT),
                ],
            );
        }

        StudentProfile::query()->updateOrCreate(
            ['user_id' => $baseStudent->id],
            [
                'nis' => 'DEMO-NIS-000',
                'nisn' => 'DEMO-NISN-000',
                'gender' => 'L',
                'birth_place' => 'Muara Sabak',
                'birth_date' => now()->subYears(16)->toDateString(),
                'parent_name' => 'Orang Tua Murid Demo',
                'parent_phone' => '08000000000',
            ],
        );

        $academicYear = now()->month >= 7 ? now()->year : now()->year - 1;
        $year = AcademicYear::query()->firstOrCreate(
            ['school_id' => $school->id, 'name' => "{$academicYear}/".($academicYear + 1)],
            [
                'starts_on' => "{$academicYear}-07-01",
                'ends_on' => ($academicYear + 1).'-06-30',
                'is_active' => true,
            ],
        );
        $semester = Semester::query()->firstOrCreate(
            ['academic_year_id' => $year->id, 'number' => 1],
            [
                'school_id' => $school->id,
                'name' => 'Ganjil (DEMO)',
                'starts_on' => $year->starts_on,
                'ends_on' => $academicYear.'-12-31',
                'is_active' => true,
            ],
        );
        Semester::query()->firstOrCreate(
            ['academic_year_id' => $year->id, 'number' => 2],
            [
                'school_id' => $school->id,
                'name' => 'Genap (DEMO)',
                'starts_on' => ($academicYear + 1).'-01-01',
                'ends_on' => $year->ends_on,
                'is_active' => false,
            ],
        );

        $majors = [];
        foreach ([
            ['DEMO-UMUM', 'Kelas Umum (DEMO)'],
            ['DEMO-DIGITAL', 'Teknologi Digital (DEMO)'],
        ] as [$code, $name]) {
            $majors[$code] = Major::query()->updateOrCreate(
                ['school_id' => $school->id, 'code' => $code],
                ['name' => $name, 'description' => 'Program studi contoh untuk pengujian portal.', 'is_active' => true],
            );
        }

        $classGroups = [];
        foreach ([
            ['DEMO-PORTAL-X', 10, 'DEMO-UMUM'],
            ['DEMO-PORTAL-XI', 11, 'DEMO-DIGITAL'],
        ] as [$name, $grade, $majorCode]) {
            $classGroup = ClassGroup::query()->updateOrCreate(
                ['academic_year_id' => $year->id, 'name' => $name],
                [
                    'school_id' => $school->id,
                    'major_id' => $majors[$majorCode]->id,
                    'homeroom_teacher_id' => $teacher->id,
                    'grade_level' => $grade,
                    'capacity' => 36,
                    'is_active' => true,
                ],
            );
            $classGroups[] = $classGroup;
        }

        $students = collect($students)->unique('id')->values();
        foreach ($students as $index => $student) {
            $classGroup = $classGroups[$index % count($classGroups)];
            ClassEnrollment::query()->updateOrCreate(
                ['class_group_id' => $classGroup->id, 'student_id' => $student->id],
                ['enrolled_at' => $year->starts_on, 'status' => 'active'],
            );
        }

        $subjects = [];
        foreach ([
            ['DEMO-MTK', 'Matematika Dasar (DEMO)', 'umum'],
            ['DEMO-BIN', 'Bahasa Indonesia (DEMO)', 'umum'],
            ['DEMO-INF', 'Informatika Dasar (DEMO)', 'kejuruan'],
        ] as [$code, $name, $category]) {
            $subjects[] = Subject::query()->updateOrCreate(
                ['school_id' => $school->id, 'code' => $code],
                ['name' => $name, 'category' => $category, 'description' => 'Mata pelajaran contoh untuk pengujian portal.', 'is_active' => true],
            );
        }

        $classrooms = [];
        foreach ($classGroups as $classIndex => $classGroup) {
            foreach ($subjects as $subjectIndex => $subject) {
                $teachingAssignment = TeachingAssignment::query()->updateOrCreate(
                    [
                        'class_group_id' => $classGroup->id,
                        'subject_id' => $subject->id,
                        'teacher_id' => $teacher->id,
                        'semester_id' => $semester->id,
                    ],
                    ['weekly_hours' => 2 + $subjectIndex],
                );
                $classroom = Classroom::query()->updateOrCreate(
                    ['teaching_assignment_id' => $teachingAssignment->id],
                    [
                        'school_id' => $school->id,
                        'created_by' => $teacher->id,
                        'title' => $subject->name.' • '.$classGroup->name,
                        'code' => $subject->code.'-'.$classGroup->id,
                        'description' => 'Kelas digital untuk uji portal guru dan murid (DEMO).',
                        'status' => 'published',
                        'published_at' => now(),
                    ],
                );
                $classrooms[] = $classroom;
                $this->seedClassroomActivity($school, $teacher, $classGroup, $classroom, $subject, $classIndex, $subjectIndex);
            }
        }

        return [
            'teacher' => $teacher->username,
            'classes' => count($classGroups),
            'students' => $students->count(),
            'subjects' => count($subjects),
            'classrooms' => count($classrooms),
            'new_accounts' => $newAccounts,
        ];
    }

    private function seedClassroomActivity(
        School $school,
        User $teacher,
        ClassGroup $classGroup,
        Classroom $classroom,
        Subject $subject,
        int $classIndex,
        int $subjectIndex,
    ): void {
        $students = ClassEnrollment::query()
            ->where('class_group_id', $classGroup->id)
            ->where('status', 'active')
            ->orderBy('student_id')
            ->get()
            ->pluck('student_id');

        $section = CourseSection::query()->updateOrCreate(
            ['classroom_id' => $classroom->id, 'position' => 1],
            [
                'title' => 'Materi Pengantar (DEMO)',
                'description' => 'Bagian materi untuk latihan penggunaan kelas digital.',
                'is_published' => true,
            ],
        );
        LearningMaterial::query()->updateOrCreate(
            ['course_section_id' => $section->id, 'position' => 1],
            [
                'title' => 'Ringkasan '.$subject->name,
                'type' => 'text',
                'summary' => 'Materi latihan bertanda DEMO.',
                'content' => "Materi contoh {$subject->name}.\n\nGunakan bagian ini untuk mencoba tampilan kelas digital, membuka materi, dan menandai progres belajar. Materi ini bukan bahan ajar resmi.",
                'external_url' => null,
                'duration_minutes' => 15,
                'is_preview' => true,
                'is_published' => true,
                'published_at' => now(),
            ],
        );

        $dueAt = now()->addDays(3 + $classIndex + $subjectIndex)->setTime(23, 59);
        $assignment = Assignment::query()->updateOrCreate(
            ['classroom_id' => $classroom->id, 'title' => 'Latihan Terstruktur (DEMO)'],
            [
                'created_by' => $teacher->id,
                'instructions' => 'Kerjakan latihan contoh ini. Jelaskan proses dan unggah jawaban latihan; semua data pada kelas ini hanya untuk pengujian.',
                'opens_at' => now()->subDay(),
                'due_at' => $dueAt,
                'max_score' => 100,
                'allow_text' => true,
                'allow_link' => true,
                'allow_file' => true,
                'allow_resubmit' => true,
                'max_file_mb' => 20,
                'status' => 'published',
                'published_at' => now()->subDay(),
            ],
        );
        $completedAssignment = Assignment::query()->updateOrCreate(
            ['classroom_id' => $classroom->id, 'title' => 'Refleksi Materi (DEMO)'],
            [
                'created_by' => $teacher->id,
                'instructions' => 'Tuliskan refleksi singkat tentang materi dan satu contoh penerapannya.',
                'opens_at' => now()->subDays(10),
                'due_at' => now()->subDays(2)->setTime(23, 59),
                'max_score' => 100,
                'allow_text' => true,
                'allow_link' => true,
                'allow_file' => true,
                'allow_resubmit' => true,
                'max_file_mb' => 20,
                'status' => 'published',
                'published_at' => now()->subDays(10),
            ],
        );

        $criteria = [];
        foreach ([
            ['Pemahaman Materi', 'Ketepatan memahami konsep yang dipelajari.', 50],
            ['Penjelasan dan Contoh', 'Kejelasan alur penjelasan dan relevansi contoh.', 50],
        ] as $position => [$title, $description, $points]) {
            $criteria[] = RubricCriterion::query()->updateOrCreate(
                ['assignment_id' => $completedAssignment->id, 'position' => $position + 1],
                ['title' => $title, 'description' => $description, 'max_points' => $points],
            );
        }

        foreach ($students as $index => $studentId) {
            $submission = AssignmentSubmission::query()->updateOrCreate(
                ['assignment_id' => $completedAssignment->id, 'student_id' => $studentId],
                [
                    'status' => 'returned',
                    'text_answer' => 'Saya memahami materi dan dapat menjelaskan contoh penerapannya secara runtut. Jawaban ini merupakan data latihan.',
                    'submitted_at' => now()->subDays(3),
                    'is_late' => false,
                    'attempt_no' => 1,
                    'score' => max(70, 92 - ($index * 4)),
                    'feedback' => 'Jawaban demo sudah dinilai. Periksa kembali ketepatan konsep dan kelengkapan contoh.',
                    'graded_by' => $teacher->id,
                    'graded_at' => now()->subDays(2),
                    'returned_at' => now()->subDays(2),
                ],
            );
            $this->syncRubricScores($submission, $criteria, $index);

            if ($index < 2) {
                AssignmentSubmission::query()->updateOrCreate(
                    ['assignment_id' => $assignment->id, 'student_id' => $studentId],
                    [
                        'status' => 'submitted',
                        'text_answer' => 'Jawaban contoh yang menunggu peninjauan guru.',
                        'submitted_at' => now()->subHours(2),
                        'is_late' => false,
                        'attempt_no' => 1,
                        'score' => null,
                        'feedback' => null,
                        'graded_by' => null,
                        'graded_at' => null,
                        'returned_at' => null,
                    ],
                );
            }
        }

        $quiz = Quiz::query()->updateOrCreate(
            ['classroom_id' => $classroom->id, 'title' => 'Kuis Pemahaman (DEMO)'],
            [
                'created_by' => $teacher->id,
                'description' => 'Kuis contoh untuk menguji soal pilihan ganda, esai, dan penilaian.',
                'instructions' => 'Pilih jawaban yang paling tepat dan tulis jawaban esai dengan ringkas.',
                'opens_at' => now()->subHour(),
                'closes_at' => now()->addDays(5 + $classIndex + $subjectIndex)->setTime(23, 59),
                'time_limit_minutes' => 30,
                'max_attempts' => 2,
                'shuffle_questions' => true,
                'shuffle_options' => true,
                'passing_score' => 75,
                'result_policy' => 'immediately',
                'status' => 'published',
                'published_at' => now()->subHour(),
            ],
        );

        $questions = [
            ['multiple_choice', 'Apa langkah awal yang tepat saat mempelajari konsep baru?', 'Pahami tujuan dan informasi yang tersedia sebelum menentukan langkah.', [['Mengenali konsep dan tujuan', true], ['Menebak tanpa membaca', false], ['Mengabaikan instruksi', false], ['Menyalin jawaban', false]]],
            ['multiple_choice', 'Mengapa hasil pekerjaan perlu diperiksa kembali?', 'Pemeriksaan membantu menemukan kesalahan dan menguji kesimpulan.', [['Memastikan proses dan hasil konsisten', true], ['Menghindari pemahaman', false], ['Menghapus semua catatan', false], ['Memperpanjang jawaban', false]]],
            ['essay', 'Jelaskan satu konsep yang dipelajari dan berikan contoh penerapannya.', 'Nilai berdasarkan ketepatan konsep dan relevansi contoh.', []],
        ];
        $quizQuestions = [];
        foreach ($questions as $position => [$type, $text, $explanation, $options]) {
            $item = QuestionBankItem::query()->updateOrCreate(
                ['school_id' => $school->id, 'created_by' => $teacher->id, 'question' => $text.' ('.$subject->code.')'],
                [
                    'subject_id' => $subject->id,
                    'type' => $type,
                    'explanation' => $explanation,
                    'default_points' => $type === 'essay' ? 40 : 30,
                    'is_active' => true,
                ],
            );
            foreach ($options as $optionPosition => [$optionText, $correct]) {
                $item->options()->updateOrCreate(
                    ['position' => $optionPosition + 1],
                    ['option_text' => $optionText, 'is_correct' => $correct],
                );
            }
            $quizQuestions[] = QuizQuestion::query()->updateOrCreate(
                ['quiz_id' => $quiz->id, 'question_bank_item_id' => $item->id],
                ['points' => $type === 'essay' ? 40 : 30, 'position' => $position + 1],
            );
        }

        $firstStudentId = $students->first();
        if ($firstStudentId) {
            $attempt = QuizAttempt::query()->updateOrCreate(
                ['quiz_id' => $quiz->id, 'student_id' => $firstStudentId, 'attempt_no' => 1],
                [
                    'status' => 'graded',
                    'started_at' => now()->subDays(1)->subMinutes(30),
                    'expires_at' => now()->subDays(1),
                    'submitted_at' => now()->subDays(1),
                    'auto_submitted' => false,
                    'question_order' => array_map(fn (QuizQuestion $question) => $question->id, $quizQuestions),
                    'option_order' => null,
                    'objective_score' => 60,
                    'essay_score' => 32,
                    'total_score' => 92,
                    'graded_by' => $teacher->id,
                    'graded_at' => now()->subHours(12),
                ],
            );
            foreach ($quizQuestions as $position => $quizQuestion) {
                $item = QuestionBankItem::query()->with('options')->findOrFail($quizQuestion->question_bank_item_id);
                if ($item->type === 'essay') {
                    QuizAnswer::query()->updateOrCreate(
                        ['quiz_attempt_id' => $attempt->id, 'quiz_question_id' => $quizQuestion->id],
                        [
                            'text_answer' => 'Konsep ini dapat diterapkan dengan mengidentifikasi kebutuhan, memilih langkah yang sesuai, lalu memeriksa hasilnya.',
                            'is_correct' => null,
                            'awarded_points' => 32,
                            'teacher_feedback' => 'Contoh relevan dan penjelasan cukup runtut.',
                            'saved_at' => now()->subDays(1),
                        ],
                    );
                    continue;
                }
                $correctOption = $item->options->firstWhere('is_correct', true);
                QuizAnswer::query()->updateOrCreate(
                    ['quiz_attempt_id' => $attempt->id, 'quiz_question_id' => $quizQuestion->id],
                    [
                        'selected_option_id' => $correctOption?->id,
                        'is_correct' => true,
                        'awarded_points' => 30,
                        'saved_at' => now()->subDays(1),
                    ],
                );
            }
        }

        GradebookSetting::query()->updateOrCreate(
            ['classroom_id' => $classroom->id],
            [
                'assignment_weight' => 60,
                'quiz_weight' => 40,
                'formative_weight' => 30,
                'summative_weight' => 30,
                'midterm_weight' => 20,
                'final_exam_weight' => 20,
                'passing_grade' => 75,
                'missing_as_zero' => false,
                'status' => 'published',
                'published_by' => $teacher->id,
                'published_at' => now()->subHours(1),
            ],
        );
        foreach ($students as $index => $studentId) {
            $assignmentAverage = max(70, 92 - ($index * 4));
            $quizAverage = max(70, 92 - ($index * 3));
            $score = round(($assignmentAverage * 0.6) + ($quizAverage * 0.4), 2);
            FinalGradeRecord::query()->updateOrCreate(
                ['classroom_id' => $classroom->id, 'student_id' => $studentId],
                [
                    'assignment_average' => $assignmentAverage,
                    'quiz_average' => $quizAverage,
                    'adjustment' => 0,
                    'final_score' => $score,
                    'letter_grade' => $score >= 90 ? 'A' : ($score >= 80 ? 'B' : 'C'),
                    'result_status' => $score >= 75 ? 'passed' : 'incomplete',
                    'published_by' => $teacher->id,
                    'published_at' => now()->subHours(1),
                ],
            );
        }

        foreach (range(0, 4) as $daysAgo) {
            $date = now()->subDays($daysAgo);
            $isToday = $daysAgo === 0;
            $opensAt = $isToday ? now()->subMinutes(5) : $date->copy()->setTime(8, 0);
            $closesAt = $isToday ? now()->addMinutes(30) : $date->copy()->setTime(9, 0);
            $session = AttendanceSession::query()->updateOrCreate(
                ['classroom_id' => $classroom->id, 'title' => 'Absensi Demo '.$date->format('Y-m-d')],
                [
                    'school_id' => $school->id,
                    'created_by' => $teacher->id,
                    'opens_at' => $opensAt,
                    'late_after' => $opensAt->copy()->addMinutes(15),
                    'closes_at' => $closesAt,
                    'status' => $isToday ? 'open' : 'closed',
                    'allow_manual' => true,
                    'require_gps' => false,
                    'latitude' => null,
                    'longitude' => null,
                    'radius_meters' => 0,
                    'require_dynamic_qr' => false,
                    'qr_rotation_seconds' => 30,
                    'qr_secret' => Str::random(64),
                    'require_selfie' => false,
                    'closed_at' => $isToday ? null : $closesAt,
                ],
            );

            foreach ($students as $index => $studentId) {
                if ($isToday && $index === 0) {
                    continue;
                }
                $status = match (($daysAgo + $index) % 5) {
                    0 => 'sick',
                    1 => 'permission',
                    2 => 'late',
                    default => 'present',
                };
                AttendanceRecord::query()->updateOrCreate(
                    ['attendance_session_id' => $session->id, 'student_id' => $studentId],
                    [
                        'status' => $status,
                        'method' => 'manual',
                        'checked_in_at' => in_array($status, ['present', 'late'], true)
                            ? $opensAt->copy()->addMinutes($status === 'late' ? 20 : 4)
                            : null,
                        'verified_by' => $teacher->id,
                        'note' => 'Data latihan absensi portal (DEMO).',
                    ],
                );
            }
        }

        Announcement::query()->updateOrCreate(
            ['classroom_id' => $classroom->id, 'title' => 'Agenda Uji Portal (DEMO)'],
            [
                'author_id' => $teacher->id,
                'body' => 'Agenda pengujian kelas digital. Tenggat tugas dan kuis contoh akan tampil otomatis di kalender belajar.',
                'status' => 'published',
                'is_pinned' => true,
                'published_at' => now(),
            ],
        );
    }

    private function syncRubricScores(AssignmentSubmission $submission, array $criteria, int $studentIndex): void
    {
        foreach ($criteria as $criterionIndex => $criterion) {
            RubricScore::query()->updateOrCreate(
                ['submission_id' => $submission->id, 'rubric_criterion_id' => $criterion->id],
                [
                    'points' => max(30, 46 - ($studentIndex * 3)),
                    'comment' => $criterionIndex === 0
                        ? 'Pemahaman konsep demo sudah dicatat.'
                        : 'Penjelasan dan contoh demo sudah dinilai.',
                ],
            );
        }
    }
}
