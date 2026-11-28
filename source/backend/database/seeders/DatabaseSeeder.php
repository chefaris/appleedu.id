<?php

namespace Database\Seeders;

use App\Models\School;
use App\Models\User;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $school = School::query()->updateOrCreate(
            ['code' => 'PKM-001'],
            [
                'name' => 'Pratama Kreatif Mandiri',
                'npsn' => '69912345',
                'slug' => 'pratama-kreatif-mandiri',
                'timezone' => 'Asia/Jakarta',
                'is_active' => true,
                'address' => 'Jl. Pendidikan No. 18, Muara Sabak, Jambi',
                'phone' => '+62 741 555 018',
                'email' => 'info@appleedu.id',
            ],
        );

        $users = [[
            'name' => 'Administrator appleEdu',
            'username' => 'admin',
            'email' => 'admin@appleedu.id',
            'role' => 'admin',
            'subtitle' => 'Administrator Sekolah',
        ]];

        foreach ($users as $data) {
            User::query()->updateOrCreate(
                ['email' => $data['email']],
                [...$data, 'school_id' => $school->id, 'password' => 'appleedu123', 'status' => 'active', 'email_verified_at' => now()],
            );
        }

        foreach ([
            ['name' => 'Budi Santoso, S.Pd.', 'username' => 'guru1', 'email' => 'guru1@appleedu.id', 'role' => 'teacher', 'subtitle' => 'Guru Matematika • Wali Kelas'],
            ['name' => 'Siti Aminah, M.Pd.', 'username' => 'guru2', 'email' => 'guru2@appleedu.id', 'role' => 'teacher', 'subtitle' => 'Guru Bahasa Inggris'],
            ['name' => 'Rizky Pratama, S.Kom.', 'username' => 'guru3', 'email' => 'guru3@appleedu.id', 'role' => 'teacher', 'subtitle' => 'Guru Informatika'],
        ] as $data) {
            User::query()->updateOrCreate(
                ['email' => $data['email']],
                [...$data, 'school_id' => $school->id, 'password' => 'appleedu123', 'status' => 'active', 'email_verified_at' => now()],
            );
        }

        $studentNames = [
            'Ahmad Fauzi', 'Nabila Putri', 'Dimas Pratama', 'Alya Rahmawati', 'Rafi Kurniawan',
            'Putri Lestari', 'Fajar Ramadhan', 'Intan Permata', 'Rizal Maulana', 'Citra Maharani',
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
                'subtitle' => 'Peserta Didik',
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
