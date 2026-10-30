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
        $school = School::firstOrFail();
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
            ['PPLG', 'Pengembangan Perangkat Lunak dan Gim', 'Konsentrasi keahlian pemrograman web, mobile apps, database engineering, dan game development.'],
            ['TJKT', 'Teknik Jaringan Komputer dan Telekomunikasi', 'Konsentrasi keahlian perancangan arsitektur jaringan, server Linux, MikroTik/Cisco, dan cyber security.'],
            ['DKV', 'Desain Komunikasi Visual', 'Konsentrasi keahlian UI/UX design, visual branding, motion graphic, dan multimedia interaktif.'],
        ] as [$code, $name, $desc]) {
            $majors[$code] = Major::updateOrCreate(
                ['school_id' => $school->id, 'code' => $code],
                ['name' => $name, 'description' => $desc, 'is_active' => true],
            );
        }

        $teachers = [
            'guru1' => User::where('username', 'guru1')->firstOrFail(),
            'guru2' => User::where('username', 'guru2')->firstOrFail(),
            'guru3' => User::where('username', 'guru3')->firstOrFail(),
            'guru4' => User::where('username', 'guru4')->firstOrFail(),
            'guru5' => User::where('username', 'guru5')->firstOrFail(),
        ];
        $teacherIndex = 1;
        foreach ($teachers as $teacher) {
            TeacherProfile::updateOrCreate(
                ['user_id' => $teacher->id],
                [
                    'employee_no' => 'GTK-PKM-'.str_pad((string) $teacherIndex, 3, '0', STR_PAD_LEFT),
                    'expertise' => $teacher->subtitle,
                    'is_homeroom_eligible' => true,
                ],
            );
            $teacherIndex++;
        }

        $subjects = [];
        $subjectDefinitions = [
            ['PWPB', 'Pemrograman Web & Perangkat Bergerak', 'kejuruan', 'Pembelajaran RESTful API, arsitektur fullstack web, dan mobile application.'],
            ['BASISDATA', 'Basis Data & SQL Terapan', 'kejuruan', 'Perancangan ERD, normalisasi relasional (1NF-3NF), dan query optimization.'],
            ['PBO', 'Pemrograman Berorientasi Objek', 'kejuruan', 'Penerapan konsep OOP (Inheritance, Polymorphism, Encapsulation) pada software industri.'],
            ['AIJ', 'Administrasi Infrastruktur Jaringan', 'kejuruan', 'Konfigurasi VLAN, routing dinamis OSPF, dan manajemen router MikroTik.'],
            ['UIUX', 'Desain Antarmuka & UX', 'kejuruan', 'Prinsip desain antarmuka, user journey, wireframing, dan interactive prototyping Figma.'],
            ['PKK-TI', 'Produk Kreatif & Kewirausahaan IT', 'kejuruan', 'Simulasi software house, agile development, dan peluncuran produk digital.'],
            ['MTK-TI', 'Matematika Terapan Informatika', 'umum', 'Aljabar boolean, matriks logika, dan algoritma komputasi terapan.'],
            ['BIG-TI', 'Bahasa Inggris Teknis & IT', 'umum', 'Technical documentation reading, professional email, and client presentation.'],
            ['BIN', 'Bahasa Indonesia Komunikasi Kerja', 'umum', 'Penyusunan laporan proyek rekayasa perangkat lunak dan komunikasi profesional.'],
            ['PPKN', 'Pendidikan Pancasila & Kewarganegaraan', 'umum', 'Etika profesi teknologi informasi, hak cipta software, dan kepatuhan hukum digital.'],
        ];

        foreach ($subjectDefinitions as [$code, $name, $category, $desc]) {
            $subjects[$code] = Subject::updateOrCreate(
                ['school_id' => $school->id, 'code' => $code],
                ['name' => $name, 'category' => $category, 'description' => $desc, 'is_active' => true],
            );
        }

        $classDefinitions = [
            ['X PPLG 1', 10, 'PPLG', $teachers['guru4']],
            ['X PPLG 2', 10, 'PPLG', $teachers['guru1']],
            ['X TJKT 1', 10, 'TJKT', $teachers['guru2']],
            ['XI PPLG 1', 11, 'PPLG', $teachers['guru1']], // Main testing class for guru1 & siswa
            ['XI TJKT 1', 11, 'TJKT', $teachers['guru2']], // Main testing class for guru2
            ['XII PPLG 1', 12, 'PPLG', $teachers['guru3']],
            ['XII TJKT 1', 12, 'TJKT', $teachers['guru2']],
        ];

        $students = User::where('school_id', $school->id)->where('role', 'student')->orderBy('id')->get()->values();
        $createdClasses = [];

        foreach ($classDefinitions as $classIndex => [$name, $grade, $majorCode, $homeroomTeacher]) {
            $class = ClassGroup::updateOrCreate(
                ['academic_year_id' => $currentYear->id, 'name' => $name],
                [
                    'school_id' => $school->id,
                    'major_id' => $majors[$majorCode]->id,
                    'homeroom_teacher_id' => $homeroomTeacher->id,
                    'grade_level' => $grade,
                    'capacity' => 36,
                    'is_active' => true,
                ],
            );
            $createdClasses[$name] = $class;
        }

        // Student Enrollment distribution
        // Students 0..3 -> XI PPLG 1
        // Students 4..6 -> XI TJKT 1
        // Students 7..10 -> X PPLG 1
        // Students 11..13 -> X TJKT 1
        // Students 14..16 -> XII PPLG 1
        // Students 17..19 -> XII TJKT 1
        $enrollmentMap = [
            0 => 'XI PPLG 1',
            1 => 'XI PPLG 1',
            2 => 'XI PPLG 1',
            3 => 'XI PPLG 1',
            4 => 'XI TJKT 1',
            5 => 'XI TJKT 1',
            6 => 'XI TJKT 1',
            7 => 'X PPLG 1',
            8 => 'X PPLG 1',
            9 => 'X PPLG 1',
            10 => 'X PPLG 1',
            11 => 'X TJKT 1',
            12 => 'X TJKT 1',
            13 => 'X TJKT 1',
            14 => 'XII PPLG 1',
            15 => 'XII PPLG 1',
            16 => 'XII PPLG 1',
            17 => 'XII TJKT 1',
            18 => 'XII TJKT 1',
            19 => 'XII TJKT 1',
        ];

        foreach ($students as $studentIndex => $student) {
            $targetClassName = $enrollmentMap[$studentIndex] ?? 'XI PPLG 1';
            $targetClass = $createdClasses[$targetClassName];

            StudentProfile::updateOrCreate(
                ['user_id' => $student->id],
                [
                    'nis' => '2026'.str_pad((string) ($studentIndex + 101), 3, '0', STR_PAD_LEFT),
                    'nisn' => '006260'.str_pad((string) ($studentIndex + 1001), 4, '0', STR_PAD_LEFT),
                    'gender' => $studentIndex % 2 === 0 ? 'L' : 'P',
                    'parent_name' => 'Orang Tua '.$student->name,
                ],
            );

            ClassEnrollment::updateOrCreate(
                ['class_group_id' => $targetClass->id, 'student_id' => $student->id],
                ['enrolled_at' => '2025-07-14', 'status' => 'active'],
            );
        }

        // Subject teaching assignments per class group
        $classSubjectAssignments = [
            'XI PPLG 1' => [
                ['PWPB', 'guru1', 6],
                ['BASISDATA', 'guru3', 4],
                ['PBO', 'guru1', 4],
                ['UIUX', 'guru1', 3],
                ['PKK-TI', 'guru3', 4],
                ['MTK-TI', 'guru4', 3],
                ['BIG-TI', 'guru5', 3],
                ['BIN', 'guru5', 2],
                ['PPKN', 'guru4', 2],
            ],
            'XI TJKT 1' => [
                ['AIJ', 'guru2', 6],
                ['PKK-TI', 'guru2', 4],
                ['MTK-TI', 'guru4', 3],
                ['BIG-TI', 'guru5', 3],
                ['BIN', 'guru5', 2],
                ['PPKN', 'guru4', 2],
            ],
            'X PPLG 1' => [
                ['PWPB', 'guru1', 4],
                ['BASISDATA', 'guru3', 3],
                ['MTK-TI', 'guru4', 4],
                ['BIG-TI', 'guru5', 3],
            ],
            'X PPLG 2' => [
                ['PWPB', 'guru1', 4],
                ['BASISDATA', 'guru3', 3],
                ['MTK-TI', 'guru4', 4],
                ['BIG-TI', 'guru5', 3],
            ],
            'X TJKT 1' => [
                ['AIJ', 'guru2', 4],
                ['MTK-TI', 'guru4', 4],
                ['BIG-TI', 'guru5', 3],
            ],
            'XII PPLG 1' => [
                ['PWPB', 'guru1', 6],
                ['PBO', 'guru1', 4],
                ['PKK-TI', 'guru3', 6],
            ],
            'XII TJKT 1' => [
                ['AIJ', 'guru2', 6],
                ['PKK-TI', 'guru2', 6],
            ],
        ];

        foreach ($classSubjectAssignments as $className => $assignments) {
            $class = $createdClasses[$className];
            foreach ($assignments as [$subjCode, $teacherKey, $hours]) {
                TeachingAssignment::updateOrCreate(
                    [
                        'class_group_id' => $class->id,
                        'subject_id' => $subjects[$subjCode]->id,
                        'teacher_id' => $teachers[$teacherKey]->id,
                        'semester_id' => $semester->id,
                    ],
                    ['weekly_hours' => $hours],
                );
            }
        }
    }
}

