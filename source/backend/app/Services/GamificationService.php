<?php

namespace App\Services;

use App\Models\AssignmentSubmission;
use App\Models\AttendanceRecord;
use App\Models\QuizAttempt;
use App\Models\StudentProfile;
use App\Models\StudentXpLog;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;

class GamificationService
{
    /**
     * Konfigurasi Level & Ambang Batas XP
     */
    public const LEVEL_TIERS = [
        1 => ['min' => 0, 'max' => 99, 'title' => 'Pelajar Pemula', 'badge_icon' => '🌱'],
        2 => ['min' => 100, 'max' => 249, 'title' => 'Pelajar Rajin', 'badge_icon' => '📚'],
        3 => ['min' => 250, 'max' => 499, 'title' => 'Cendekia Muda', 'badge_icon' => '⚡'],
        4 => ['min' => 500, 'max' => 999, 'title' => 'Bintang Kelas', 'badge_icon' => '🌟'],
        5 => ['min' => 1000, 'max' => 1999, 'title' => 'Teladan Sekolah', 'badge_icon' => '👑'],
        6 => ['min' => 2000, 'max' => PHP_INT_MAX, 'title' => 'Master Akademi', 'badge_icon' => '🏆'],
    ];

    /**
     * Daftar Definisi Lencana Prestasi Resmi
     */
    public const BADGE_DEFINITIONS = [
        'first_step' => [
            'key' => 'first_step',
            'title' => 'Langkah Perdana',
            'description' => 'Menyelesaikan aktivitas pembelajaran pertama di platform appleEdu.',
            'icon' => '🚀',
            'color' => 'blue',
        ],
        'perfect_score' => [
            'key' => 'perfect_score',
            'title' => 'Skor Sempurna',
            'description' => 'Mendapatkan nilai sempurna (100) pada tugas atau ujian CBT.',
            'icon' => '💯',
            'color' => 'amber',
        ],
        'disciplined' => [
            'key' => 'disciplined',
            'title' => 'Pejuang Disiplin',
            'description' => 'Mengumpulkan tugas akademik secara tertib tepat waktu.',
            'icon' => '⏰',
            'color' => 'emerald',
        ],
        'attendance_star' => [
            'key' => 'attendance_star',
            'title' => 'Presensi Teladan',
            'description' => 'Menghadiri sesi absensi tatap muka / daring secara konsisten.',
            'icon' => '⭐',
            'color' => 'yellow',
        ],
        'cbt_integrity' => [
            'key' => 'cbt_integrity',
            'title' => 'Integritas CBT',
            'description' => 'Menyelesaikan ujian CBT tanpa tercatat pelanggaran tab / anti-cheat.',
            'icon' => '🛡️',
            'color' => 'indigo',
        ],
        'scholar_level' => [
            'key' => 'scholar_level',
            'title' => 'Cendekia Unggul',
            'description' => 'Berhasil naik ke Level 3 Cendekia dengan perolehan lebih dari 250 XP.',
            'icon' => '👑',
            'color' => 'purple',
        ],
    ];

    /**
     * Hitung level berdasarkan total XP.
     */
    public static function calculateLevel(int $xp): int
    {
        foreach (self::LEVEL_TIERS as $lvl => $tier) {
            if ($xp >= $tier['min'] && $xp <= $tier['max']) {
                return $lvl;
            }
        }
        return 1;
    }

    /**
     * Dapatkan detail tingkatan level saat ini dan progress ke tingkatan berikutnya.
     */
    public static function getLevelProgress(int $xp): array
    {
        $level = self::calculateLevel($xp);
        $currentTier = self::LEVEL_TIERS[$level] ?? self::LEVEL_TIERS[1];
        $nextTier = self::LEVEL_TIERS[$level + 1] ?? null;

        $xpInCurrentLevel = $xp - $currentTier['min'];
        $xpNeededForNext = $nextTier ? ($nextTier['min'] - $currentTier['min']) : 1000;
        $progressPercent = $nextTier
            ? min(100, max(0, round(($xpInCurrentLevel / $xpNeededForNext) * 100)))
            : 100;

        return [
            'level' => $level,
            'title' => $currentTier['title'],
            'icon' => $currentTier['badge_icon'],
            'current_xp' => $xp,
            'min_xp' => $currentTier['min'],
            'next_level_xp' => $nextTier ? $nextTier['min'] : null,
            'progress_percent' => $progressPercent,
        ];
    }

    /**
     * Berikan XP kepada siswa dengan pencatatan log transparan.
     */
    public function awardXp(int $studentId, int $points, string $activityType, string $title, ?int $referenceId = null): array
    {
        return DB::transaction(function () use ($studentId, $points, $activityType, $title, $referenceId) {
            $profile = StudentProfile::firstOrCreate(['user_id' => $studentId]);

            // Catat log
            StudentXpLog::create([
                'student_id' => $studentId,
                'points' => $points,
                'activity_type' => $activityType,
                'title' => $title,
                'reference_id' => $referenceId,
                'created_at' => Carbon::now(),
            ]);

            $newXp = max(0, ($profile->xp_points ?? 0) + $points);
            $newLevel = self::calculateLevel($newXp);

            // Periksa lencana otomatis
            $badges = $profile->badges ?? [];
            if (!in_array('first_step', $badges)) {
                $badges[] = 'first_step';
            }
            if ($newLevel >= 3 && !in_array('scholar_level', $badges)) {
                $badges[] = 'scholar_level';
            }

            $profile->update([
                'xp_points' => $newXp,
                'level' => $newLevel,
                'badges' => array_values(array_unique($badges)),
            ]);

            return [
                'awarded_points' => $points,
                'total_xp' => $newXp,
                'level' => $newLevel,
                'level_progress' => self::getLevelProgress($newXp),
                'badges' => $profile->badges,
            ];
        });
    }

    /**
     * Hitung ulang dan sinkronkan data gamifikasi siswa dari riwayat aktivitas nyata.
     */
    public function syncStudentGamification(int $studentId): array
    {
        $profile = StudentProfile::firstOrCreate(['user_id' => $studentId]);

        $attendanceCount = AttendanceRecord::where('student_id', $studentId)->where('status', 'present')->count();
        $lateAttendanceCount = AttendanceRecord::where('student_id', $studentId)->where('status', 'late')->count();
        $submissionCount = AssignmentSubmission::where('student_id', $studentId)->whereNotNull('submitted_at')->count();
        $perfectSubmissions = AssignmentSubmission::where('student_id', $studentId)->where('score', '>=', 95)->count();
        $quizCount = QuizAttempt::where('student_id', $studentId)->whereNotNull('submitted_at')->count();
        $perfectQuizzes = QuizAttempt::where('student_id', $studentId)->where('total_score', '>=', 95)->count();
        $hasViolationCol = \Illuminate\Support\Facades\Schema::hasColumn('quiz_attempts', 'violations_count');
        $cleanCbtCount = $hasViolationCol
            ? QuizAttempt::where('student_id', $studentId)->whereNotNull('submitted_at')->where('violations_count', 0)->count()
            : 0;

        // Hitung akumulasi XP
        $baseXp = ($attendanceCount * 15)
            + ($lateAttendanceCount * 10)
            + ($submissionCount * 35)
            + ($perfectSubmissions * 25)
            + ($quizCount * 40)
            + ($perfectQuizzes * 50)
            + ($cleanCbtCount * 10);

        // Jika siswa belum ada data, beri sedikit starter XP
        $totalXp = max(50, $baseXp);
        $level = self::calculateLevel($totalXp);

        $badges = [];
        if ($totalXp > 0 || $submissionCount > 0 || $quizCount > 0) {
            $badges[] = 'first_step';
        }
        if ($perfectQuizzes > 0 || $perfectSubmissions > 0) {
            $badges[] = 'perfect_score';
        }
        if ($submissionCount >= 1) {
            $badges[] = 'disciplined';
        }
        if ($attendanceCount >= 5) {
            $badges[] = 'attendance_star';
        }
        if ($cleanCbtCount >= 1) {
            $badges[] = 'cbt_integrity';
        }
        if ($level >= 3) {
            $badges[] = 'scholar_level';
        }

        $profile->update([
            'xp_points' => $totalXp,
            'level' => $level,
            'streak_days' => max(1, $profile->streak_days ?? 3),
            'badges' => array_values(array_unique($badges)),
        ]);

        // Buat log starter jika belum ada
        if (StudentXpLog::where('student_id', $studentId)->count() === 0) {
            StudentXpLog::create([
                'student_id' => $studentId,
                'points' => $totalXp,
                'activity_type' => 'sync_init',
                'title' => 'Akumulasi Poin Prestasi Pembelajaran',
                'reference_id' => null,
                'created_at' => Carbon::now()->subDays(1),
            ]);
        }

        return [
            'total_xp' => $totalXp,
            'level' => $level,
            'badges' => $badges,
            'level_progress' => self::getLevelProgress($totalXp),
        ];
    }
}
