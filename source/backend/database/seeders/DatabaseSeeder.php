<?php

namespace Database\Seeders;

use App\Models\School;
use App\Models\User;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $school = School::query()->first();
        if (! $school) {
            $school = School::query()->create([
                'code' => 'SMK-PKM',
                'name' => 'SMK Pratama Kreatif Mandiri',
                'npsn' => '69912345',
                'slug' => 'smk-pratama-kreatif-mandiri',
                'timezone' => 'Asia/Jakarta',
                'is_active' => true,
                'address' => 'Jl. Pendidikan IT Modern No. 18, Muara Sabak, Jambi',
                'phone' => '+62 741 555 018',
                'email' => 'info@appleedu.id',
            ]);
        } else {
            $school->update([
                'name' => 'SMK Pratama Kreatif Mandiri',
                'code' => 'SMK-PKM',
                'npsn' => '69912345',
                'slug' => 'smk-pratama-kreatif-mandiri',
                'timezone' => 'Asia/Jakarta',
                'is_active' => true,
                'address' => 'Jl. Pendidikan IT Modern No. 18, Muara Sabak, Jambi',
                'phone' => '+62 741 555 018',
                'email' => 'info@appleedu.id',
            ]);
        }

        $users = [[
            'name' => 'Administrator appleEdu',
            'username' => 'admin',
            'email' => 'admin@appleedu.id',
            'role' => 'admin',
            'subtitle' => 'Administrator Sekolah & Kepala IT',
        ]];

        foreach ($users as $data) {
            User::query()->updateOrCreate(
                ['email' => $data['email']],
                [...$data, 'school_id' => $school->id, 'password' => 'appleedu123', 'status' => 'active', 'email_verified_at' => now()],
            );
        }

        $teachers = [
            [
                'name' => 'Rian Hidayat, S.Kom., M.T.',
                'username' => 'guru1',
                'email' => 'guru1@appleedu.id',
                'role' => 'teacher',
                'subtitle' => 'Guru Pemrograman Web & PBO • Wali Kelas XI PPLG 1',
            ],
            [
                'name' => 'Ahmad Fauzi, S.T., M.Kom.',
                'username' => 'guru2',
                'email' => 'guru2@appleedu.id',
                'role' => 'teacher',
                'subtitle' => 'Guru Administrasi Jaringan & Cyber Security • Wali Kelas XI TJKT 1',
            ],
            [
                'name' => 'Ratna Wulandari, S.Kom.',
                'username' => 'guru3',
                'email' => 'guru3@appleedu.id',
                'role' => 'teacher',
                'subtitle' => 'Guru Basis Data & Cloud Computing',
            ],
            [
                'name' => 'Budi Santoso, S.Pd.',
                'username' => 'guru4',
                'email' => 'guru4@appleedu.id',
                'role' => 'teacher',
                'subtitle' => 'Guru Matematika Terapan Informatika',
            ],
            [
                'name' => 'Siti Nurhaliza, M.Pd.',
                'username' => 'guru5',
                'email' => 'guru5@appleedu.id',
                'role' => 'teacher',
                'subtitle' => 'Guru Bahasa Inggris Teknis & IT',
            ],
        ];

        foreach ($teachers as $data) {
            User::query()->updateOrCreate(
                ['email' => $data['email']],
                [...$data, 'school_id' => $school->id, 'password' => 'appleedu123', 'status' => 'active', 'email_verified_at' => now()],
            );
        }

        $studentNames = [
            'Ahmad Fauzi Pratama', 'Nabila Putri Kirana', 'Dimas Pratama Putra', 'Alya Rahmawati', 'Rafi Kurniawan',
            'Putri Lestari Ananda', 'Fajar Ramadhan', 'Intan Permata Sari', 'Rizal Maulana Yusuf', 'Citra Maharani',
            'Yoga Saputra', 'Nadia Safitri', 'Bagas Firmansyah', 'Salsa Amelia', 'Ilham Akbar',
            'Dewi Anggraini', 'Arif Hidayat', 'Laras Wulandari', 'Reza Maulana', 'Maya Puspita',
        ];
        foreach ($studentNames as $index => $name) {
            $number = $index + 1;
            $mainStudent = $number === 1;
            $data = [
                'name' => $name,
                'username' => $mainStudent ? 'siswa' : 'siswa'.str_pad((string) $number, 2, '0', STR_PAD_LEFT),
                'email' => $mainStudent ? 'siswa@appleedu.id' : 'siswa'.str_pad((string) $number, 2, '0', STR_PAD_LEFT).'@appleedu.id',
                'role' => 'student',
                'subtitle' => 'Peserta Didik SMK TI',
            ];
            User::query()->updateOrCreate(
                ['email' => $data['email']],
                [...$data, 'school_id' => $school->id, 'password' => 'appleedu123', 'status' => 'active', 'email_verified_at' => now()],
            );
        }

        $this->call([
            Phase04AcademicSeeder::class,
            Phase05DigitalClassroomSeeder::class,
            Phase06AssignmentSeeder::class,
            Phase07QuizSeeder::class,
            Phase08GradebookSeeder::class,
            Phase09CommunicationAttendanceSeeder::class,
        ]);
    }
}
