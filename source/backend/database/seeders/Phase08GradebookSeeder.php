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
        $classroom = Classroom::where('created_by', $teacher->id)->orderBy('id')->firstOrFail();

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
        foreach ($studentIds as $studentIndex => $studentId) {
            $objectiveScore = $studentIndex === 0 ? 80 : 70;
            $essayScore = $studentIndex === 0 ? 16 : 14;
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

            foreach ($quiz->questions as $question) {
                $item = $question->bankItem;
                if ($item->type === 'essay') {
                    QuizAnswer::updateOrCreate(
                        ['quiz_attempt_id' => $attempt->id, 'quiz_question_id' => $question->id],
                        [
                            'text_answer' => 'Saya menerapkan konsep dengan mengidentifikasi informasi, membandingkan pilihan, dan memeriksa kembali hasil berdasarkan bukti.',
                            'awarded_points' => $studentIndex === 0 ? 8 : 7,
                            'teacher_feedback' => 'Jawaban relevan; sertakan lebih banyak bukti atau contoh untuk memperkuat penjelasan.',
                            'saved_at' => now()->subDays(2),
                        ],
                    );
                    continue;
                }

                $correct = $item->options->firstWhere('is_correct', true);
                $isCorrect = $studentIndex === 0 || ((int) $question->position + $studentIndex) % 8 !== 0;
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

            $assignmentAverage = max(70, 92 - ($studentIndex * 4));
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
