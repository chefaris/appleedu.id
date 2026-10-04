<?php

namespace Database\Seeders;

use App\Models\Classroom;
use App\Models\ClassEnrollment;
use App\Models\CourseSection;
use App\Models\LearningMaterial;
use App\Models\MaterialProgress;
use App\Models\TeachingAssignment;
use App\Models\User;
use Illuminate\Database\Seeder;

class Phase05DigitalClassroomSeeder extends Seeder
{
    public function run(): void
    {
        $student = User::where('username', 'siswa')->firstOrFail();
        $studentClassId = ClassEnrollment::where('student_id', $student->id)->where('status', 'active')->value('class_group_id');
        $assignments = TeachingAssignment::query()
            ->with(['teacher', 'subject', 'classGroup'])
            ->orderBy('id')
            ->get();

        foreach ($assignments as $assignment) {
            $classroom = Classroom::updateOrCreate(
                ['teaching_assignment_id' => $assignment->id],
                [
                    'school_id' => $assignment->teacher->school_id,
                    'created_by' => $assignment->teacher_id,
                    'title' => $assignment->subject->name.' • '.$assignment->classGroup->name,
                    'code' => $assignment->subject->code.'-'.$assignment->classGroup->id,
                    'description' => 'Ruang belajar '.$assignment->subject->name.' untuk kelas '.$assignment->classGroup->name.'.',
                    'status' => 'published',
                    'published_at' => now(),
                ],
            );

            foreach ([
                ['position' => 1, 'title' => 'Bab 1 • Konsep Dasar', 'description' => 'Pengenalan konsep inti dan kosakata utama.'],
                ['position' => 2, 'title' => 'Bab 2 • Penerapan dan Latihan', 'description' => 'Penerapan konsep melalui contoh dan latihan.'],
            ] as $chapter) {
                $section = CourseSection::updateOrCreate(
                    ['classroom_id' => $classroom->id, 'position' => $chapter['position']],
                    ['title' => $chapter['title'], 'description' => $chapter['description'], 'is_published' => true],
                );
                $material = LearningMaterial::updateOrCreate(
                    ['course_section_id' => $section->id, 'position' => 1],
                    [
                        'title' => $chapter['title'].' — '.$assignment->subject->name,
                        'type' => 'text',
                        'summary' => $chapter['description'],
                        'content' => "Materi ".$assignment->subject->name." kelas ".$assignment->classGroup->name.".\n\n".$chapter['description']." Baca ringkasan, catat istilah penting, dan diskusikan contoh penerapan bersama guru.",
                        'external_url' => 'https://buku.kemdikbud.go.id/',
                        'duration_minutes' => 25,
                        'is_preview' => $chapter['position'] === 1,
                        'is_published' => true,
                        'published_at' => now(),
                    ],
                );
                if ((int) $assignment->class_group_id === (int) $studentClassId && $chapter['position'] === 1) {
                    MaterialProgress::updateOrCreate(
                        ['learning_material_id' => $material->id, 'student_id' => $student->id],
                        ['status' => 'completed', 'progress_percent' => 100, 'first_opened_at' => now()->subDays(3), 'last_opened_at' => now()->subDays(2), 'completed_at' => now()->subDays(2)],
                    );
                }
            }
        }
    }
}
