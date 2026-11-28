<?php

namespace Database\Seeders;

use App\Models\AcademicYear;
use App\Models\ClassEnrollment;
use App\Models\ClassGroup;
use App\Models\Major;
use App\Models\School;
use App\Models\Semester;
use App\Models\StudentProfile;
use App\Models\Subject;
use App\Models\TeacherProfile;
use App\Models\TeachingAssignment;
use App\Models\User;
use Illuminate\Database\Seeder;

class Phase04AcademicSeeder extends Seeder
{
    public function run(): void
    {
        $school = School::where('code', 'PKM-001')->firstOrFail();
        $currentYear = AcademicYear::updateOrCreate(
            ['school_id' => $school->id, 'name' => '2025/2026'],
            ['starts_on' => '2025-07-14', 'ends_on' => '2026-06-26', 'is_active' => true],
        );
        $archiveYear = AcademicYear::updateOrCreate(
            ['school_id' => $school->id, 'name' => '2024/2025'],
            ['starts_on' => '2024-07-15', 'ends_on' => '2025-06-27', 'is_active' => false],
        );
        $semester = Semester::updateOrCreate(
            ['academic_year_id' => $currentYear->id, 'number' => 1],
            ['school_id' => $school->id, 'name' => 'Ganjil', 'starts_on' => '2025-07-14', 'ends_on' => '2025-12-19', 'is_active' => true],
        );
        Semester::updateOrCreate(
            ['academic_year_id' => $archiveYear->id, 'number' => 2],
            ['school_id' => $school->id, 'name' => 'Genap', 'starts_on' => '2025-01-06', 'ends_on' => '2025-06-27', 'is_active' => false],
        );

        $majors = [];
        foreach ([
            ['MIPA', 'Matematika dan Ilmu Pengetahuan Alam'],
            ['IPS', 'Ilmu Pengetahuan Sosial'],
            ['PPLG', 'Pengembangan Perangkat Lunak dan Gim'],
        ] as [$code, $name]) {
            $majors[$code] = Major::updateOrCreate(
                ['school_id' => $school->id, 'code' => $code],
                ['name' => $name, 'description' => 'Program '.$name, 'is_active' => true],
            );
        }

        $teachers = [
            User::where('username', 'guru1')->firstOrFail(),
            User::where('username', 'guru2')->firstOrFail(),
            User::where('username', 'guru3')->firstOrFail(),
        ];
        foreach ($teachers as $index => $teacher) {
            TeacherProfile::updateOrCreate(
                ['user_id' => $teacher->id],
                ['employee_no' => 'GTK-PKM-'.str_pad((string) ($index + 1), 3, '0', STR_PAD_LEFT), 'expertise' => $teacher->subtitle, 'is_homeroom_eligible' => $index === 0],
            );
        }

        $subjects = [];
        foreach ([
            ['MTK', 'Matematika', 'umum'],
            ['BIN', 'Bahasa Indonesia', 'umum'],
            ['BIG', 'Bahasa Inggris', 'umum'],
            ['FIS', 'Fisika', 'umum'],
            ['BIO', 'Biologi', 'umum'],
            ['KIM', 'Kimia', 'umum'],
            ['INF', 'Informatika', 'kejuruan'],
            ['PKN', 'Pendidikan Kewarganegaraan', 'umum'],
            ['SEJ', 'Sejarah Indonesia', 'umum'],
            ['PPLG', 'Pengembangan Perangkat Lunak', 'kejuruan'],
        ] as [$code, $name, $category]) {
            $subjects[] = Subject::updateOrCreate(
                ['school_id' => $school->id, 'code' => $code],
                ['name' => $name, 'category' => $category, 'description' => 'Pembelajaran '.$name.' di Pratama Kreatif Mandiri.', 'is_active' => true],
            );
        }

        $classDefinitions = [
            ['X-A', 10, 'MIPA'],
            ['X-B', 10, 'PPLG'],
            ['XI-MIPA-1', 11, 'MIPA'],
            ['XI-IPS-1', 11, 'IPS'],
            ['XII-MIPA-1', 12, 'MIPA'],
            ['XII-IPS-1', 12, 'IPS'],
        ];
        $students = User::where('school_id', $school->id)->where('role', 'student')->orderBy('id')->get()->values();
        $classes = [];
        foreach ($classDefinitions as $classIndex => [$name, $grade, $majorCode]) {
            $class = ClassGroup::updateOrCreate(
                ['academic_year_id' => $currentYear->id, 'name' => $name],
                ['school_id' => $school->id, 'major_id' => $majors[$majorCode]->id, 'homeroom_teacher_id' => $teachers[0]->id, 'grade_level' => $grade, 'capacity' => 36, 'is_active' => true],
            );
            $classes[] = $class;
            foreach ($students as $studentIndex => $student) {
                if ($studentIndex % count($classDefinitions) !== $classIndex) {
                    continue;
                }
                StudentProfile::updateOrCreate(
                    ['user_id' => $student->id],
                    ['nis' => '2026'.str_pad((string) ($studentIndex + 1), 3, '0', STR_PAD_LEFT), 'nisn' => '00626'.str_pad((string) ($studentIndex + 1), 5, '0', STR_PAD_LEFT), 'gender' => $studentIndex % 2 === 0 ? 'L' : 'P', 'parent_name' => 'Orang Tua '.$student->name],
                );
                ClassEnrollment::updateOrCreate(
                    ['class_group_id' => $class->id, 'student_id' => $student->id],
                    ['enrolled_at' => '2025-07-14', 'status' => 'active'],
                );
            }

            foreach ($subjects as $subjectIndex => $subject) {
                $teacher = match ($subject->code) {
                    'BIG', 'BIN' => $teachers[1],
                    'INF', 'PPLG' => $teachers[2],
                    default => $teachers[$subjectIndex % count($teachers)],
                };
                TeachingAssignment::updateOrCreate(
                    ['class_group_id' => $class->id, 'subject_id' => $subject->id, 'teacher_id' => $teacher->id, 'semester_id' => $semester->id],
                    ['weekly_hours' => 2 + ($subjectIndex % 3)],
                );
            }
        }
    }
}
