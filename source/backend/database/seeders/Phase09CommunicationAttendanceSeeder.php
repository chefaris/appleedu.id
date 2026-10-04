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
        $classroom = Classroom::with('teachingAssignment')->orderBy('id')->first();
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
            ['Kalender Akademik 2025/2026', 'Semester ganjil telah dimulai. Periksa jadwal kelas dan agenda pembelajaran pada kalender akademik sekolah.'],
            ['Literasi Digital dan Keamanan Akun', 'Gunakan kata sandi yang kuat, jaga kerahasiaan akun, dan laporkan pesan mencurigakan kepada wali kelas.'],
            ['Pekan Karya Pratama Kreatif Mandiri', 'Seluruh siswa diundang menampilkan karya terbaik pada pekan kreativitas sekolah. Informasi jadwal akan dibagikan melalui wali kelas.'],
        ];
        foreach ($announcements as $index => [$title, $body]) {
            Announcement::updateOrCreate(
                ['classroom_id' => $classroom->id, 'title' => $title],
                ['author_id' => $teacher->id, 'body' => $body, 'status' => 'published', 'is_pinned' => $index === 0, 'published_at' => now()->subDays(2 - $index)],
            );
        }

        DiscussionPost::firstOrCreate(
            ['classroom_id' => $classroom->id, 'user_id' => $teacher->id, 'body' => 'Apa contoh penerapan materi minggu ini yang kalian temui di lingkungan sekitar?'],
            ['parent_id' => null],
        );
        DiscussionPost::firstOrCreate(
            ['classroom_id' => $classroom->id, 'user_id' => $studentIds[0], 'body' => 'Saya mencoba menerapkan materi pada proyek sederhana di rumah dan mencatat prosesnya.'],
            ['parent_id' => null],
        );
        UserNotification::firstOrCreate(
            ['user_id' => $studentIds[0], 'type' => 'announcement', 'title' => 'Pengumuman baru: '.$announcements[0][0]],
            ['body' => 'Buka pusat komunikasi untuk membaca informasi resmi sekolah.', 'action_url' => '/communications', 'data' => ['classroom_id' => $classroom->id]],
        );

        foreach (range(0, 29) as $daysAgo) {
            $date = now()->subDays($daysAgo);
            $isToday = $daysAgo === 0;
            $opensAt = $isToday ? now()->subMinutes(5) : $date->copy()->setTime(7, 0);
            $closesAt = $isToday ? now()->addMinutes(45) : $date->copy()->setTime(8, 0);
            $session = AttendanceSession::updateOrCreate(
                ['classroom_id' => $classroom->id, 'title' => 'Absensi Harian '.$date->format('Y-m-d')],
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
                        'note' => 'Data demo kehadiran harian.',
                    ],
                );
            }
        }
    }
}
