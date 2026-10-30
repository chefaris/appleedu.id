<?php

namespace Database\Seeders;

use App\Models\Announcement;
use App\Models\AttendanceRecord;
use App\Models\AttendanceSession;
use App\Models\ClassEnrollment;
use App\Models\Classroom;
use App\Models\DiscussionPost;
use App\Models\User;
use App\Models\UserNotification;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class Phase09CommunicationAttendanceSeeder extends Seeder
{
    public function run(): void
    {
        $classroom = Classroom::whereHas('teachingAssignment.classGroup', fn ($q) => $q->where('name', 'XI PPLG 1'))
            ->with('teachingAssignment')
            ->first() ?? Classroom::with('teachingAssignment')->orderBy('id')->first();

        if (! $classroom) {
            return;
        }
        $teacher = User::findOrFail($classroom->teachingAssignment->teacher_id);
        $studentIds = ClassEnrollment::where('class_group_id', $classroom->teachingAssignment->class_group_id)
            ->where('status', 'active')
            ->orderBy('student_id')
            ->pluck('student_id')
            ->values();
        if ($studentIds->isEmpty()) {
            return;
        }

        $announcements = [
            [
                'Sosialisasi Praktik Kerja Lapangan (PKL) Industri Software 2025/2026',
                'Diberitahukan kepada seluruh siswa kelas XI SMK Pratama Kreatif Mandiri bahwa sosialisasi penempatan PKL/Magang di industri software house, startup teknologi, dan mitra industri (DUDI) akan diselenggarakan pada hari Senin depan di Aula Utama. Mohon siapkan portofolio GitHub dan CV terbaru.',
            ],
            [
                'Persiapan Uji Kompetensi Keahlian (UKK) Skema Pemrograman Web LSP-P1',
                'Kisi-kisi dan lembar verifikasi portofolio untuk sertifikasi BNSP teknisi muda pemrograman web telah dirilis. Seluruh peserta didik dapat mempelajari standar unit kompetensi melalui modul laboratorium kejuruan.',
            ],
            [
                'Pekan Kreativitas Teknologi & Lomba Inovasi Software SMK Pratama',
                'Pendaftaran Hackathon & Coding Competition tingkat sekolah dengan tema "Digital Solution for Local Community" resmi dibuka. Bentuk tim maksimal 3 orang dan submit proposal ide proyek aplikasi Anda paling lambat akhir bulan ini.',
            ],
        ];

        foreach ($announcements as $index => [$title, $body]) {
            Announcement::updateOrCreate(
                ['classroom_id' => $classroom->id, 'title' => $title],
                ['author_id' => $teacher->id, 'body' => $body, 'status' => 'published', 'is_pinned' => $index === 0, 'published_at' => now()->subDays(2 - $index)],
            );
        }

        $post1 = DiscussionPost::firstOrCreate(
            [
                'classroom_id' => $classroom->id,
                'user_id' => $teacher->id,
                'body' => 'Halo rekan-rekan siswa XI PPLG 1! Silakan gunakan forum ini jika mengalami kendala saat konfigurasi CORS atau koneksi RESTful API Laravel dengan React SPA.',
            ],
            ['parent_id' => null],
        );

        $post2 = DiscussionPost::firstOrCreate(
            [
                'classroom_id' => $classroom->id,
                'user_id' => $studentIds[0],
                'body' => 'Pak Rian, untuk autentikasi API di frontend React, apakah lebih disarankan menggunakan HttpOnly Cookie atau Authorization Bearer Token di localStorage?',
            ],
            ['parent_id' => null],
        );

        DiscussionPost::firstOrCreate(
            [
                'classroom_id' => $classroom->id,
                'user_id' => $teacher->id,
                'parent_id' => $post2->id,
            ],
            [
                'body' => 'Pertanyaan sangat bagus Ahmad! HttpOnly Cookie memberikan proteksi terbaik terhadap serangan XSS pada web browser. Namun jika API dirancang untuk multi-platform (misalnya mobile app Flutter), Bearer Token yang disimpan di secure storage menjadi standar arsitektur industri.',
            ],
        );

        UserNotification::firstOrCreate(
            ['user_id' => $studentIds[0], 'type' => 'announcement', 'title' => 'Pengumuman Baru: '.$announcements[0][0]],
            ['body' => 'Buka pusat komunikasi untuk membaca informasi resmi pelaksanaan PKL Industri.', 'action_url' => '/communications', 'data' => ['classroom_id' => $classroom->id]],
        );

        foreach (range(0, 29) as $daysAgo) {
            $date = now()->subDays($daysAgo);
            $isToday = $daysAgo === 0;
            $opensAt = $isToday ? now()->subMinutes(5) : $date->copy()->setTime(7, 0);
            $closesAt = $isToday ? now()->addMinutes(45) : $date->copy()->setTime(8, 0);
            $session = AttendanceSession::updateOrCreate(
                ['classroom_id' => $classroom->id, 'title' => 'Presensi Harian '.$date->format('d/m/Y')],
                [
                    'school_id' => $classroom->school_id,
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

            foreach ($studentIds as $studentIndex => $studentId) {
                if ($isToday && $studentIndex === 0) {
                    continue;
                }
                $statusCode = ($daysAgo + $studentIndex) % 12;
                $status = match ($statusCode) {
                    0 => 'sick',
                    1 => 'permission',
                    default => $statusCode % 7 === 0 ? 'late' : 'present',
                };
                AttendanceRecord::updateOrCreate(
                    ['attendance_session_id' => $session->id, 'student_id' => $studentId],
                    [
                        'status' => $status,
                        'method' => 'manual',
                        'checked_in_at' => in_array($status, ['present', 'late'], true) ? $opensAt->copy()->addMinutes($status === 'late' ? 20 : 4) : null,
                        'verified_by' => $teacher->id,
                        'note' => 'Presensi sesi jam kejuruan informatika.',
                    ],
                );
            }
        }
    }
}

