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
        // Target main class XI PPLG 1
        $classroom = Classroom::where('created_by', $teacher->id)
            ->whereHas('teachingAssignment.classGroup', fn ($q) => $q->where('name', 'XI PPLG 1'))
            ->first() ?? Classroom::where('created_by', $teacher->id)->orderBy('id')->firstOrFail();

        $assignmentsData = [
            [
                'title' => 'Tugas Proyek 01 — Perancangan RESTful API Sistem Perpustakaan Sekolah',
                'instructions' => "Rancang dan buat RESTful API untuk Sistem Perpustakaan Sekolah SMK Pratama Kreatif Mandiri menggunakan Laravel.\n\n### Ketentuan Teknis:\n1. Sediakan endpoint CRUD lengkap untuk resource Buku:\n   - `GET /api/v1/books` (List buku dengan pagination)\n   - `POST /api/v1/books` (Tambah buku baru)\n   - `GET /api/v1/books/{id}` (Detail spesifik buku)\n   - `PUT /api/v1/books/{id}` (Perbarui informasi buku)\n   - `DELETE /api/v1/books/{id}` (Hapus buku)\n2. Gunakan Form Request Validation untuk memvalidasi input judul, pengarang, penerbit, dan tahun terbit.\n3. Format kembalian wajib berupa JSON standar dengan status code HTTP yang sesuai (200, 201, 422, 404).\n4. Lampirkan link repository GitHub atau file ZIP project.",
                'dueInDays' => 7,
            ],
            [
                'title' => 'Tugas Mandiri 02 — Normalisasi Database Transaksi Kasir (3NF)',
                'instructions' => "Buat analisis normalisasi database untuk modul kasir minimarket sekolah dari bentuk Unnormalized Form (UNF), First Normal Form (1NF), Second Normal Form (2NF), hingga Third Normal Form (3NF).\n\nSertakan relasi tabel (ERD), penentuan Primary Key, Foreign Key, dan skrip SQL DDL pembuatan tabel (CREATE TABLE).",
                'dueInDays' => 12,
            ],
        ];

        foreach ($assignmentsData as $data) {
            Assignment::updateOrCreate(
                ['classroom_id' => $classroom->id, 'title' => $data['title']],
                [
                    'created_by' => $teacher->id,
                    'instructions' => $data['instructions'],
                    'opens_at' => now()->subDay(),
                    'due_at' => now()->addDays($data['dueInDays'])->setTime(23, 59),
                    'max_score' => 100,
                    'allow_text' => true,
                    'allow_link' => true,
                    'allow_file' => true,
                    'allow_resubmit' => true,
                    'max_file_mb' => 25,
                    'status' => 'published',
                    'published_at' => now()->subDay(),
                ],
            );
        }

        $completed = Assignment::updateOrCreate(
            ['classroom_id' => $classroom->id, 'title' => 'Tugas Proyek 03 — Mini Project Todo App Fullstack (Selesai)'],
            [
                'created_by' => $teacher->id,
                'instructions' => "Bangun aplikasi Mini Project Todo App Fullstack dengan menghubungkan frontend React + Tailwind CSS ke backend REST API Laravel. Implementasikan fitur filter status dan pencarian data.",
                'opens_at' => now()->subDays(14),
                'due_at' => now()->subDays(3)->setTime(23, 59),
                'max_score' => 100,
                'allow_text' => true,
                'allow_link' => true,
                'allow_file' => true,
                'allow_resubmit' => true,
                'max_file_mb' => 25,
                'status' => 'published',
                'published_at' => now()->subDays(14),
            ],
        );

        $criteria = [
            ['Kelengkapan Endpoint & Fungsionalitas CRUD', 'Semua operasi CRUD bekerja dengan baik sesuai spesifikasi requirement.', 40],
            ['Penanganan Validasi Request & Status Code HTTP', 'Validasi input aman dan respons HTTP mengembalikan status code semantik.', 30],
            ['Kerapian Struktur Kode & Clean Architecture', 'Mematuhi standar koding PSR-12, pemisahan Controller dan Service/Model.', 30],
        ];

        $criterionModels = [];
        foreach ($criteria as $index => [$title, $description, $points]) {
            $criterionModels[] = RubricCriterion::updateOrCreate(
                ['assignment_id' => $completed->id, 'position' => $index + 1],
                ['title' => $title, 'description' => $description, 'max_points' => $points],
            );
        }

        $classGroupId = $classroom->teachingAssignment->class_group_id;
        $studentIds = ClassEnrollment::where('class_group_id', $classGroupId)
            ->where('status', 'active')
            ->orderBy('student_id')
            ->pluck('student_id');

        $feedbackTemplates = [
            'Sangat baik! Implementasi controller, form request validation, dan response JSON sudah rapi dan mematuhi standar best practice. Pertahankan prestasimu.',
            'Bagus sekali. Struktur kode sudah modular dan clean. Perhatikan sedikit penanganan pesan error ketika database disconnected.',
            'Hasil pengerjaan memuaskan. Endpoint CRUD berjalan lancar dan dokumentasi README di GitHub sangat jelas.',
            'Kerja bagus! Validasi data sudah lengkap, antarmuka frontend juga responsif saat dicoba di resolusi mobile.',
        ];

        foreach ($studentIds as $index => $studentId) {
            $score = max(75, 95 - ($index * 4));
            $submission = AssignmentSubmission::updateOrCreate(
                ['assignment_id' => $completed->id, 'student_id' => $studentId],
                [
                    'status' => 'returned',
                    'text_answer' => "Berikut penyerahan Tugas Mini Project Todo App Fullstack.\n\nBackend dibangun menggunakan Laravel 11 RESTful API dengan endpoint yang aman dan teruji. Frontend menggunakan React SPA dengan Tailwind CSS.\n\nLink Repository GitHub: https://github.com/pratamakreatif/todo-app-student-".($index + 1)."\nDemo Live: https://todo-demo-student".($index + 1).".appleedu.id",
                    'submitted_at' => now()->subDays(4),
                    'is_late' => false,
                    'attempt_no' => 1,
                    'score' => $score,
                    'feedback' => $feedbackTemplates[$index % count($feedbackTemplates)],
                    'graded_by' => $teacher->id,
                    'graded_at' => now()->subDays(3),
                    'returned_at' => now()->subDays(3),
                ],
            );

            foreach ($criterionModels as $cIdx => $criterion) {
                $maxPts = $criterion->max_points;
                $awarded = max(20, (int) round(($score / 100) * $maxPts));
                RubricScore::updateOrCreate(
                    ['submission_id' => $submission->id, 'rubric_criterion_id' => $criterion->id],
                    [
                        'points' => min($maxPts, $awarded),
                        'comment' => $cIdx === 0 ? 'Fungsionalitas CRUD lengkap dan responsif.' : ($cIdx === 1 ? 'Validasi request berjalan dengan baik.' : 'Struktur kode rapi.'),
                    ],
                );
            }
        }
    }
}

