<?php

namespace Database\Seeders;

use App\Models\Assignment;
use App\Models\AssignmentSubmission;
use App\Models\ClassEnrollment;
use App\Models\Classroom;
use App\Models\RubricCriterion;
use App\Models\RubricScore;
use App\Models\User;
use Illuminate\Database\Seeder;

class Phase06AssignmentSeeder extends Seeder
{
    public function run(): void
    {
        $teacher = User::where('username', 'guru1')->firstOrFail();
        $classroom = Classroom::where('created_by', $teacher->id)->orderBy('id')->firstOrFail();

        foreach ([
            ['Tugas 01 — Latihan Konsep Dasar', 'Kerjakan latihan konsep pada Bab 1. Sertakan langkah penyelesaian dan penjelasan singkat.', 7],
            ['Tugas 02 — Penerapan dan Analisis', 'Terapkan konsep pada contoh kasus yang diberikan dan jelaskan alasan pemilihan metode.', 10],
        ] as [$title, $instructions, $dueInDays]) {
            Assignment::updateOrCreate(
                ['classroom_id' => $classroom->id, 'title' => $title],
                [
                    'created_by' => $teacher->id,
                    'instructions' => $instructions,
                    'opens_at' => now()->subDay(),
                    'due_at' => now()->addDays($dueInDays)->setTime(23, 59),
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
        }

        $completed = Assignment::updateOrCreate(
            ['classroom_id' => $classroom->id, 'title' => 'Tugas 03 — Refleksi Pembelajaran'],
            [
                'created_by' => $teacher->id,
                'instructions' => 'Buat refleksi 200–300 kata tentang konsep yang dipelajari dan berikan satu contoh penerapannya.',
                'opens_at' => now()->subDays(14),
                'due_at' => now()->subDays(3)->setTime(23, 59),
                'max_score' => 100,
                'allow_text' => true,
                'allow_link' => true,
                'allow_file' => true,
                'allow_resubmit' => true,
                'max_file_mb' => 20,
                'status' => 'published',
                'published_at' => now()->subDays(14),
            ],
        );

        $criteria = [
            ['Pemahaman Konsep', 'Ketepatan memahami dan menjelaskan konsep pembelajaran.', 50],
            ['Penerapan dan Argumentasi', 'Kejelasan contoh, alasan, dan struktur jawaban.', 50],
        ];
        $criterionModels = [];
        foreach ($criteria as $index => [$title, $description, $points]) {
            $criterionModels[] = RubricCriterion::updateOrCreate(
                ['assignment_id' => $completed->id, 'position' => $index + 1],
                ['title' => $title, 'description' => $description, 'max_points' => $points],
            );
        }

        $classGroupId = $classroom->teachingAssignment->class_group_id;
        $studentIds = ClassEnrollment::where('class_group_id', $classGroupId)->where('status', 'active')->orderBy('student_id')->pluck('student_id');
        foreach ($studentIds as $index => $studentId) {
            $submission = AssignmentSubmission::updateOrCreate(
                ['assignment_id' => $completed->id, 'student_id' => $studentId],
                [
                    'status' => 'returned',
                    'text_answer' => 'Saya memahami konsep utama dan dapat menerapkannya pada contoh di lingkungan sekolah. Saya membandingkan beberapa cara penyelesaian, lalu memilih cara yang paling sesuai karena langkahnya terukur dan hasilnya mudah diperiksa.',
                    'submitted_at' => now()->subDays(4),
                    'is_late' => false,
                    'attempt_no' => 1,
                    'score' => max(70, 92 - ($index * 4)),
                    'feedback' => 'Pemahaman dan contoh penerapan baik. Pertahankan penjelasan yang runtut.',
                    'graded_by' => $teacher->id,
                    'graded_at' => now()->subDays(3),
                    'returned_at' => now()->subDays(3),
                ],
            );

            foreach ($criterionModels as $criterionIndex => $criterion) {
                RubricScore::updateOrCreate(
                    ['submission_id' => $submission->id, 'rubric_criterion_id' => $criterion->id],
                    ['points' => max(35, 46 - ($index * 2)), 'comment' => $criterionIndex === 0 ? 'Konsep dijelaskan dengan tepat.' : 'Contoh dan alasan disajikan dengan jelas.'],
                );
            }
        }
    }
}
