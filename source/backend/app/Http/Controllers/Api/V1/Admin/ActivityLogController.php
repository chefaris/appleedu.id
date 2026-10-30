<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\Assignment;
use App\Models\AssignmentSubmission;
use App\Models\AttendanceRecord;
use App\Models\AttendanceSession;
use App\Models\Classroom;
use App\Models\LearningMaterial;
use App\Models\PasswordResetRequest;
use App\Models\Quiz;
use App\Models\QuizAttempt;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

class ActivityLogController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $schoolId = (int) $request->user()->school_id;
        $category = $request->query('category', 'all');
        $search = strtolower(trim((string) $request->query('search', '')));
        $dateFilter = $request->query('date_filter', 'all'); // today, 7d, 30d, all

        $startDate = match ($dateFilter) {
            'today' => now()->startOfDay(),
            '7d' => now()->subDays(7)->startOfDay(),
            '30d' => now()->subDays(30)->startOfDay(),
            default => null,
        };

        $logs = collect();

        // 1. Sesi Presensi
        if (in_array($category, ['all', 'presensi'])) {
            $sessions = AttendanceSession::where('school_id', $schoolId)
                ->with(['classroom.teachingAssignment.subject:id,name', 'classroom.teachingAssignment.classGroup:id,name', 'creator:id,name,role,email'])
                ->when($startDate, fn($q) => $q->where('created_at', '>=', $startDate))
                ->latest()
                ->limit(30)
                ->get();

            foreach ($sessions as $s) {
                $sub = $s->classroom?->teachingAssignment?->subject?->name ?? 'Mata Pelajaran';
                $cg = $s->classroom?->teachingAssignment?->classGroup?->name ?? 'Kelas';
                $logs->push([
                    'id' => 'att_sess_' . $s->id,
                    'category' => 'presensi',
                    'action' => 'Sesi Presensi',
                    'title' => 'Pembukaan Sesi Presensi: ' . ($s->title ?: 'Pertemuan'),
                    'description' => "Guru {$s->creator?->name} membuka sesi presensi untuk {$cg} pada mapel {$sub}.",
                    'actor' => [
                        'name' => $s->creator?->name ?? 'Sistem/Guru',
                        'role' => $s->creator?->role ?? 'teacher',
                        'email' => $s->creator?->email ?? '-',
                    ],
                    'badge' => ['label' => 'Presensi', 'color' => 'emerald'],
                    'timestamp' => $s->created_at->toISOString(),
                    'metadata' => [
                        'Tipe' => 'Sesi Presensi',
                        'Kelas' => $cg,
                        'Mata Pelajaran' => $sub,
                        'Status Sesi' => $s->status ?? 'closed',
                        'Mulai' => $s->starts_at ? Carbon::parse($s->starts_at)->format('d M Y H:i') : '-',
                    ]
                ]);
            }

            // Presensi Siswa (recent records)
            $records = AttendanceRecord::whereHas('session', fn($q) => $q->where('school_id', $schoolId))
                ->with(['student:id,name,role,email', 'session.classroom.teachingAssignment.subject:id,name', 'session.classroom.teachingAssignment.classGroup:id,name'])
                ->when($startDate, fn($q) => $q->where('created_at', '>=', $startDate))
                ->latest()
                ->limit(30)
                ->get();

            foreach ($records as $r) {
                $statusMap = [
                    'present' => 'Hadir',
                    'late' => 'Terlambat',
                    'sick' => 'Sakit',
                    'permission' => 'Izin',
                    'absent' => 'Alpa',
                    'dispensation' => 'Dispensasi',
                ];
                $stText = $statusMap[$r->status] ?? $r->status;
                $cg = $r->session?->classroom?->teachingAssignment?->classGroup?->name ?? '-';
                $sub = $r->session?->classroom?->teachingAssignment?->subject?->name ?? '-';

                $logs->push([
                    'id' => 'att_rec_' . $r->id,
                    'category' => 'presensi',
                    'action' => 'Presensi Siswa',
                    'title' => "Presensi: {$r->student?->name} ({$stText})",
                    'description' => "Siswa {$r->student?->name} tercatat status {$stText} pada sesi presensi {$sub} ({$cg})." . ($r->notes ? " Catatan: {$r->notes}" : ''),
                    'actor' => [
                        'name' => $r->student?->name ?? 'Siswa',
                        'role' => 'student',
                        'email' => $r->student?->email ?? '-',
                    ],
                    'badge' => ['label' => 'Absensi: ' . $stText, 'color' => $r->status === 'present' ? 'emerald' : ($r->status === 'late' ? 'amber' : 'blue')],
                    'timestamp' => $r->created_at->toISOString(),
                    'metadata' => [
                        'Siswa' => $r->student?->name,
                        'Status' => $stText,
                        'Kelas' => $cg,
                        'Mata Pelajaran' => $sub,
                        'Catatan' => $r->notes ?: '-',
                    ]
                ]);
            }
        }

        // 2. Tugas & Pengumpulan
        if (in_array($category, ['all', 'tugas'])) {
            $assignments = Assignment::whereHas('classroom', fn($q) => $q->where('school_id', $schoolId))
                ->with(['creator:id,name,role,email', 'classroom.teachingAssignment.subject:id,name', 'classroom.teachingAssignment.classGroup:id,name'])
                ->when($startDate, fn($q) => $q->where('created_at', '>=', $startDate))
                ->latest()
                ->limit(25)
                ->get();

            foreach ($assignments as $a) {
                $sub = $a->classroom?->teachingAssignment?->subject?->name ?? '-';
                $cg = $a->classroom?->teachingAssignment?->classGroup?->name ?? '-';
                $logs->push([
                    'id' => 'asg_' . $a->id,
                    'category' => 'tugas',
                    'action' => 'Tugas Baru',
                    'title' => 'Pembuatan Tugas: ' . $a->title,
                    'description' => "Guru {$a->creator?->name} merilis tugas '{$a->title}' untuk {$cg} mapel {$sub}.",
                    'actor' => [
                        'name' => $a->creator?->name ?? 'Guru',
                        'role' => $a->creator?->role ?? 'teacher',
                        'email' => $a->creator?->email ?? '-',
                    ],
                    'badge' => ['label' => 'Tugas', 'color' => 'indigo'],
                    'timestamp' => $a->created_at->toISOString(),
                    'metadata' => [
                        'Judul Tugas' => $a->title,
                        'Kelas' => $cg,
                        'Mata Pelajaran' => $sub,
                        'Batas Waktu' => $a->due_at ? Carbon::parse($a->due_at)->format('d M Y H:i') : 'Tanpa batas',
                        'Nilai Maksimal' => $a->max_score ?? 100,
                    ]
                ]);
            }

            $submissions = AssignmentSubmission::whereHas('assignment.classroom', fn($q) => $q->where('school_id', $schoolId))
                ->with(['student:id,name,role,email', 'assignment.classroom.teachingAssignment.subject:id,name', 'assignment.classroom.teachingAssignment.classGroup:id,name'])
                ->when($startDate, fn($q) => $q->where('created_at', '>=', $startDate))
                ->latest()
                ->limit(30)
                ->get();

            foreach ($submissions as $subm) {
                $asgTitle = $subm->assignment?->title ?? 'Tugas';
                $cg = $subm->assignment?->classroom?->teachingAssignment?->classGroup?->name ?? '-';
                $sub = $subm->assignment?->classroom?->teachingAssignment?->subject?->name ?? '-';

                $logs->push([
                    'id' => 'subm_' . $subm->id,
                    'category' => 'tugas',
                    'action' => 'Pengumpulan Tugas',
                    'title' => "Pengumpulan Tugas: {$asgTitle}",
                    'description' => "Siswa {$subm->student?->name} telah menyerahkan tugas '{$asgTitle}' pada kelas {$cg}.",
                    'actor' => [
                        'name' => $subm->student?->name ?? 'Siswa',
                        'role' => 'student',
                        'email' => $subm->student?->email ?? '-',
                    ],
                    'badge' => ['label' => 'Pengumpulan', 'color' => 'sky'],
                    'timestamp' => ($subm->submitted_at ? Carbon::parse($subm->submitted_at) : $subm->created_at)->toISOString(),
                    'metadata' => [
                        'Siswa' => $subm->student?->name,
                        'Judul Tugas' => $asgTitle,
                        'Kelas' => $cg,
                        'Mata Pelajaran' => $sub,
                        'Nilai' => $subm->grade !== null ? "{$subm->grade}" : 'Belum dinilai',
                        'Status' => $subm->status ?? 'submitted',
                    ]
                ]);
            }
        }

        // 3. Kuis & Ujian
        if (in_array($category, ['all', 'kuis'])) {
            $quizzes = Quiz::whereHas('classroom', fn($q) => $q->where('school_id', $schoolId))
                ->with(['classroom.teachingAssignment.subject:id,name', 'classroom.teachingAssignment.classGroup:id,name'])
                ->when($startDate, fn($q) => $q->where('created_at', '>=', $startDate))
                ->latest()
                ->limit(20)
                ->get();

            foreach ($quizzes as $q) {
                $sub = $q->classroom?->teachingAssignment?->subject?->name ?? '-';
                $cg = $q->classroom?->teachingAssignment?->classGroup?->name ?? '-';
                $logs->push([
                    'id' => 'qz_' . $q->id,
                    'category' => 'kuis',
                    'action' => 'Kuis Dibuat',
                    'title' => 'Pembuatan Kuis: ' . $q->title,
                    'description' => "Kuis '{$q->title}' dibuat pada kelas {$cg} mapel {$sub}.",
                    'actor' => [
                        'name' => 'Guru Pengampu',
                        'role' => 'teacher',
                        'email' => '-',
                    ],
                    'badge' => ['label' => 'Kuis', 'color' => 'purple'],
                    'timestamp' => $q->created_at->toISOString(),
                    'metadata' => [
                        'Judul Kuis' => $q->title,
                        'Kelas' => $cg,
                        'Mata Pelajaran' => $sub,
                    ]
                ]);
            }

            $attempts = QuizAttempt::whereHas('quiz.classroom', fn($q) => $q->where('school_id', $schoolId))
                ->with(['student:id,name,role,email', 'quiz.classroom.teachingAssignment.subject:id,name', 'quiz.classroom.teachingAssignment.classGroup:id,name'])
                ->when($startDate, fn($q) => $q->where('created_at', '>=', $startDate))
                ->latest()
                ->limit(30)
                ->get();

            foreach ($attempts as $att) {
                $qzTitle = $att->quiz?->title ?? 'Kuis';
                $cg = $att->quiz?->classroom?->teachingAssignment?->classGroup?->name ?? '-';
                $sub = $att->quiz?->classroom?->teachingAssignment?->subject?->name ?? '-';
                $score = $att->score !== null ? round((float)$att->score, 1) : '-';

                $logs->push([
                    'id' => 'attm_' . $att->id,
                    'category' => 'kuis',
                    'action' => 'Pengerjaan Kuis',
                    'title' => "Pengerjaan Kuis: {$qzTitle} (Skor: {$score})",
                    'description' => "Siswa {$att->student?->name} menyelesaikan pengerjaan kuis '{$qzTitle}' dengan skor {$score}.",
                    'actor' => [
                        'name' => $att->student?->name ?? 'Siswa',
                        'role' => 'student',
                        'email' => $att->student?->email ?? '-',
                    ],
                    'badge' => ['label' => 'Skor: ' . $score, 'color' => 'violet'],
                    'timestamp' => ($att->submitted_at ? Carbon::parse($att->submitted_at) : $att->created_at)->toISOString(),
                    'metadata' => [
                        'Siswa' => $att->student?->name,
                        'Judul Kuis' => $qzTitle,
                        'Skor Didapat' => $score,
                        'Kelas' => $cg,
                        'Mata Pelajaran' => $sub,
                    ]
                ]);
            }
        }

        // 4. Materi Pembelajaran & Kelas
        if (in_array($category, ['all', 'materi'])) {
            $classrooms = Classroom::where('school_id', $schoolId)
                ->with(['creator:id,name,role,email', 'teachingAssignment.subject:id,name', 'teachingAssignment.classGroup:id,name'])
                ->when($startDate, fn($q) => $q->where('created_at', '>=', $startDate))
                ->latest()
                ->limit(20)
                ->get();

            foreach ($classrooms as $c) {
                $sub = $c->teachingAssignment?->subject?->name ?? '-';
                $cg = $c->teachingAssignment?->classGroup?->name ?? '-';

                $logs->push([
                    'id' => 'cls_' . $c->id,
                    'category' => 'materi',
                    'action' => 'Kelas Dibuat',
                    'title' => 'Pembuatan Kelas Digital: ' . $c->title,
                    'description' => "Kelas digital '{$c->title}' untuk {$cg} mapel {$sub} dibuat oleh {$c->creator?->name}.",
                    'actor' => [
                        'name' => $c->creator?->name ?? 'Guru',
                        'role' => $c->creator?->role ?? 'teacher',
                        'email' => $c->creator?->email ?? '-',
                    ],
                    'badge' => ['label' => 'Kelas Digital', 'color' => 'blue'],
                    'timestamp' => $c->created_at->toISOString(),
                    'metadata' => [
                        'Judul Kelas' => $c->title,
                        'Kelas' => $cg,
                        'Mata Pelajaran' => $sub,
                        'Status' => $c->status ?? 'active',
                    ]
                ]);
            }

            $materials = LearningMaterial::whereHas('section.classroom', fn($q) => $q->where('school_id', $schoolId))
                ->with(['section.classroom.teachingAssignment.subject:id,name', 'section.classroom.teachingAssignment.classGroup:id,name'])
                ->when($startDate, fn($q) => $q->where('created_at', '>=', $startDate))
                ->latest()
                ->limit(25)
                ->get();

            foreach ($materials as $m) {
                $cls = $m->section?->classroom;
                $sub = $cls?->teachingAssignment?->subject?->name ?? '-';
                $cg = $cls?->teachingAssignment?->classGroup?->name ?? '-';

                $logs->push([
                    'id' => 'mat_' . $m->id,
                    'category' => 'materi',
                    'action' => 'Materi Baru',
                    'title' => 'Publikasi Materi: ' . $m->title,
                    'description' => "Materi '{$m->title}' (tipe: {$m->type}) diunggah pada kelas {$cls?->title}.",
                    'actor' => [
                        'name' => 'Guru Pengampu',
                        'role' => 'teacher',
                        'email' => '-',
                    ],
                    'badge' => ['label' => 'Materi ' . strtoupper($m->type ?? 'FILE'), 'color' => 'teal'],
                    'timestamp' => $m->created_at->toISOString(),
                    'metadata' => [
                        'Judul Materi' => $m->title,
                        'Tipe Materi' => $m->type ?? 'file',
                        'Kelas' => $cg,
                        'Mata Pelajaran' => $sub,
                    ]
                ]);
            }
        }

        // 5. Keamanan & Reset Password
        if (in_array($category, ['all', 'keamanan'])) {
            $resets = PasswordResetRequest::whereHas('user', fn($q) => $q->where('school_id', $schoolId))
                ->with(['user:id,name,role,email', 'handler:id,name,role,email'])
                ->when($startDate, fn($q) => $q->where('created_at', '>=', $startDate))
                ->latest()
                ->limit(25)
                ->get();

            foreach ($resets as $pr) {
                $st = $pr->status;
                $desc = $st === 'completed'
                    ? "Reset password untuk {$pr->user?->name} ({$pr->user?->role}) telah diselesaikan oleh {$pr->handler?->name}."
                    : "Pengguna {$pr->user?->name} mengajukan permohonan reset password.";

                $logs->push([
                    'id' => 'pwd_' . $pr->id,
                    'category' => 'keamanan',
                    'action' => $st === 'completed' ? 'Password Direset' : 'Permintaan Reset Password',
                    'title' => 'Keamanan Akun: ' . ($st === 'completed' ? 'Password Berhasil Direset' : 'Pengajuan Reset Password'),
                    'description' => $desc,
                    'actor' => [
                        'name' => $pr->user?->name ?? 'Pengguna',
                        'role' => $pr->user?->role ?? 'user',
                        'email' => $pr->user?->email ?? '-',
                    ],
                    'badge' => ['label' => 'Keamanan: ' . ucfirst($st), 'color' => $st === 'completed' ? 'emerald' : 'amber'],
                    'timestamp' => $pr->created_at->toISOString(),
                    'metadata' => [
                        'Pengguna' => $pr->user?->name,
                        'Role' => $pr->user?->role,
                        'Status Permintaan' => $st,
                        'Ditangani Oleh' => $pr->handler?->name ?? '-',
                        'Waktu Penanganan' => $pr->handled_at ? Carbon::parse($pr->handled_at)->format('d M Y H:i') : '-',
                    ]
                ]);
            }
        }

        // 6. Akademik & Pengguna Baru
        if (in_array($category, ['all', 'akademik'])) {
            $users = User::where('school_id', $schoolId)
                ->when($startDate, fn($q) => $q->where('created_at', '>=', $startDate))
                ->latest()
                ->limit(25)
                ->get();

            foreach ($users as $u) {
                $roleLabel = match ($u->role) {
                    'teacher' => 'Guru',
                    'student' => 'Siswa',
                    'admin' => 'Administrator',
                    default => ucfirst($u->role ?? 'User')
                };

                $logs->push([
                    'id' => 'usr_' . $u->id,
                    'category' => 'akademik',
                    'action' => 'Registrasi Pengguna',
                    'title' => "Pendaftaran Akun: {$u->name} ({$roleLabel})",
                    'description' => "Akun {$roleLabel} baru atas nama '{$u->name}' ({$u->username}) terdaftar dalam sistem.",
                    'actor' => [
                        'name' => $u->name,
                        'role' => $u->role,
                        'email' => $u->email,
                    ],
                    'badge' => ['label' => 'Akun: ' . $roleLabel, 'color' => 'slate'],
                    'timestamp' => $u->created_at->toISOString(),
                    'metadata' => [
                        'Nama Lengkap' => $u->name,
                        'Username' => $u->username,
                        'Peran' => $roleLabel,
                        'Email' => $u->email,
                        'No. HP / WA' => $u->phone ?? '-',
                        'Status Akun' => $u->status ?? 'active',
                    ]
                ]);
            }
        }

        // Urutkan berdasarkan timestamp descending
        $sortedLogs = $logs->sortByDesc('timestamp')->values();

        // Terapkan filter pencarian jika ada
        if (!empty($search)) {
            $sortedLogs = $sortedLogs->filter(function ($item) use ($search) {
                return str_contains(strtolower($item['title'] ?? ''), $search)
                    || str_contains(strtolower($item['description'] ?? ''), $search)
                    || str_contains(strtolower($item['action'] ?? ''), $search)
                    || str_contains(strtolower($item['actor']['name'] ?? ''), $search)
                    || str_contains(strtolower($item['actor']['email'] ?? ''), $search);
            })->values();
        }

        // Hitung ringkasan statistik
        $todayStart = now()->startOfDay();
        $weekStart = now()->subDays(7)->startOfDay();

        $stats = [
            'total_today' => $logs->filter(fn($l) => Carbon::parse($l['timestamp'])->gte($todayStart))->count(),
            'total_week' => $logs->filter(fn($l) => Carbon::parse($l['timestamp'])->gte($weekStart))->count(),
            'presensi_count' => $logs->where('category', 'presensi')->count(),
            'tugas_kuis_count' => $logs->whereIn('category', ['tugas', 'kuis'])->count(),
            'materi_count' => $logs->where('category', 'materi')->count(),
            'keamanan_count' => $logs->where('category', 'keamanan')->count(),
        ];

        return response()->json([
            'data' => $sortedLogs->take(80)->all(),
            'stats' => $stats,
        ]);
    }
}
