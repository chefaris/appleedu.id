<?php

namespace Database\Seeders;

use App\Models\ClassEnrollment;
use App\Models\Classroom;
use App\Models\GradebookSetting;
use App\Models\Quiz;
use App\Models\QuizAnswer;
use App\Models\QuizAttempt;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class Phase08GradebookSeeder extends Seeder
{
    public function run(): void
    {
        $teacher = User::where('username', 'guru1')->firstOrFail();
        $classroom = Classroom::where('created_by', $teacher->id)
            ->whereHas('teachingAssignment.classGroup', fn ($q) => $q->where('name', 'XI PPLG 1'))
            ->first() ?? Classroom::where('created_by', $teacher->id)->orderBy('id')->firstOrFail();

        GradebookSetting::updateOrCreate(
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
                'published_at' => now()->subDay(),
            ],
        );

        $quiz = Quiz::where('classroom_id', $classroom->id)
            ->where('status', 'published')
            ->with('questions.bankItem.options')
            ->first();
        if (! $quiz) {
            return;
        }

        $studentIds = ClassEnrollment::where('class_group_id', $classroom->teachingAssignment->class_group_id)
            ->where('status', 'active')
            ->orderBy('student_id')
            ->pluck('student_id');

        $essayAnswers = [
            'Autentikasi Stateful (Session) menyimpan status login di server (session memory/file) dan mengirimkan cookie session_id ke client. Sedangkan autentikasi Stateless (Token seperti Sanctum / JWT) memuat klaim data terenkripsi signature kriptografi yang dikirim pada header Authorization: Bearer. Server memverifikasi signature tanpa perlu menyimpan session state di memory, ideal untuk aplikasi RESTful API dan React SPA.',
            'Database Transaction (DB::transaction) menerapkan prinsip ACID (Atomicity, Consistency, Isolation, Durability) di mana beberapa query SQL dijalankan sebagai satu kesatuan utuh. Jika terjadi kegagalan atau exception pada salah satu operasi (misal stok berkurang tapi pembayaran gagal), sistem secara otomatis melakukan rollback ke kondisi awal sehingga integritas database tetap konsisten.',
        ];

        foreach ($studentIds as $studentIndex => $studentId) {
            $objectiveScore = $studentIndex === 0 ? 80 : max(60, 80 - ($studentIndex * 10));
            $essayScore = $studentIndex === 0 ? 18 : 16;
            $attempt = QuizAttempt::updateOrCreate(
                ['quiz_id' => $quiz->id, 'student_id' => $studentId, 'attempt_no' => 1],
                [
                    'status' => 'graded',
                    'started_at' => now()->subDays(2)->subMinutes(25),
                    'expires_at' => now()->subDays(2)->addMinutes(5),
                    'submitted_at' => now()->subDays(2),
                    'auto_submitted' => false,
                    'objective_score' => $objectiveScore,
                    'essay_score' => $essayScore,
                    'total_score' => $objectiveScore + $essayScore,
                    'graded_by' => $teacher->id,
                    'graded_at' => now()->subDay(),
                ],
            );

            $essayIdx = 0;
            foreach ($quiz->questions as $question) {
                $item = $question->bankItem;
                if ($item->type === 'essay') {
                    $answerText = $essayAnswers[$essayIdx % count($essayAnswers)];
                    $essayIdx++;
                    QuizAnswer::updateOrCreate(
                        ['quiz_attempt_id' => $attempt->id, 'quiz_question_id' => $question->id],
                        [
                            'text_answer' => $answerText,
                            'awarded_points' => $studentIndex === 0 ? 9 : 8,
                            'teacher_feedback' => 'Analisis konsep teknis sangat baik, tepat, dan runtut. Pertahankan pemahaman arsitektur ini.',
                            'saved_at' => now()->subDays(2),
                        ],
                    );
                    continue;
                }

                $correct = $item->options->firstWhere('is_correct', true);
                $isCorrect = $studentIndex === 0 || ((int) $question->position + $studentIndex) % 6 !== 0;
                $selected = $isCorrect ? $correct : $item->options->firstWhere('is_correct', false);
                QuizAnswer::updateOrCreate(
                    ['quiz_attempt_id' => $attempt->id, 'quiz_question_id' => $question->id],
                    [
                        'selected_option_id' => $selected?->id,
                        'is_correct' => $isCorrect,
                        'awarded_points' => $isCorrect ? (float) $question->points : 0,
                        'saved_at' => now()->subDays(2),
                    ],
                );
            }

            $assignmentAverage = max(75, 95 - ($studentIndex * 4));
            $quizAverage = $objectiveScore + $essayScore;
            $score = round(($assignmentAverage * 0.6) + ($quizAverage * 0.4), 2);
            DB::table('final_grade_records')->updateOrInsert(
                ['classroom_id' => $classroom->id, 'student_id' => $studentId],
                [
                    'assignment_average' => $assignmentAverage,
                    'quiz_average' => $quizAverage,
                    'adjustment' => 0,
                    'final_score' => $score,
                    'letter_grade' => $score >= 90 ? 'A' : ($score >= 80 ? 'B' : 'C'),
                    'result_status' => $score >= 75 ? 'passed' : 'incomplete',
                    'published_by' => $teacher->id,
                    'published_at' => now()->subDay(),
                    'created_at' => now(),
                    'updated_at' => now(),
                ],
            );
        }
    }
}

