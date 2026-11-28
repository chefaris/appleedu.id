<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\ClassEnrollment;
use App\Models\ClassGroup;
use App\Models\StudentProfile;
use App\Models\StudentXpLog;
use App\Models\User;
use App\Services\GamificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class GamificationController extends Controller
{
    public function __construct(
        protected GamificationService $gamificationService
    ) {}

    /**
     * Dapatkan gambaran lengkap profil gamifikasi siswa (XP, Level, Badges, Riwayat).
     */
    public function overview(Request $request): JsonResponse
    {
        $user = $request->user();
        $targetStudentId = $request->query('student_id') ? (int) $request->query('student_id') : $user->id;

        // Validasi akses jika melihat siswa lain
        if ($targetStudentId !== $user->id && !in_array($user->role, ['admin', 'teacher'])) {
            return response()->json(['message' => 'Akses ditolak.'], 403);
        }

        $student = User::where('id', $targetStudentId)->where('role', 'student')->firstOrFail();
        $profile = StudentProfile::firstOrCreate(['user_id' => $student->id]);

        // Jika profile belum memiliki XP (misal baru pertama kali), lakukan sinkronisasi awal
        if ($profile->xp_points === null || $profile->xp_points === 0) {
            $this->gamificationService->syncStudentGamification($student->id);
            $profile->refresh();
        }

        $levelProgress = GamificationService::getLevelProgress($profile->xp_points ?? 0);

        // Siapkan status lencana (Badges)
        $unlockedBadgeKeys = $profile->badges ?? [];
        $badgeList = [];
        foreach (GamificationService::BADGE_DEFINITIONS as $key => $def) {
            $badgeList[] = [
                'key' => $key,
                'title' => $def['title'],
                'description' => $def['description'],
                'icon' => $def['icon'],
                'color' => $def['color'],
                'unlocked' => in_array($key, $unlockedBadgeKeys),
            ];
        }

        // Cari rombel & peringkat di rombel
        $enrollment = ClassEnrollment::where('student_id', $student->id)->where('status', 'active')->first()
            ?: ClassEnrollment::where('student_id', $student->id)->first();

        $rankInClass = null;
        $classGroupName = null;
        if ($enrollment) {
            $classGroup = ClassGroup::find($enrollment->class_group_id);
            $classGroupName = $classGroup?->name;

            // Hitung rank
            $classStudentIds = ClassEnrollment::where('class_group_id', $enrollment->class_group_id)
                ->pluck('student_id');

            $higherXpCount = StudentProfile::whereIn('user_id', $classStudentIds)
                ->where('xp_points', '>', $profile->xp_points ?? 0)
                ->count();

            $rankInClass = $higherXpCount + 1;
        }

        // Riwayat log XP
        $recentLogs = StudentXpLog::where('student_id', $student->id)
            ->latest('created_at')
            ->take(10)
            ->get()
            ->map(fn($log) => [
                'id' => $log->id,
                'points' => $log->points,
                'activity_type' => $log->activity_type,
                'title' => $log->title,
                'created_at' => $log->created_at->format('Y-m-d H:i'),
                'time_ago' => $log->created_at->diffForHumans(),
            ]);

        return response()->json([
            'student' => [
                'id' => $student->id,
                'name' => $student->name,
                'class_group_name' => $classGroupName,
                'rank_in_class' => $rankInClass,
            ],
            'xp_points' => $profile->xp_points ?? 0,
            'level' => $levelProgress['level'],
            'level_title' => $levelProgress['title'],
            'level_icon' => $levelProgress['icon'],
            'level_progress' => $levelProgress,
            'streak_days' => $profile->streak_days ?? 1,
            'badges' => $badgeList,
            'unlocked_badges_count' => count($unlockedBadgeKeys),
            'total_badges_count' => count(GamificationService::BADGE_DEFINITIONS),
            'recent_logs' => $recentLogs,
        ]);
    }

    /**
     * Dapatkan leaderboard / papan peringkat siswa berdasarkan perolehan XP.
     */
    public function leaderboard(Request $request): JsonResponse
    {
        $user = $request->user();
        $classGroupId = $request->query('class_group_id');

        // Jika siswa tidak memilih class_group_id, prioritaskan rombel siswa sendiri
        if (!$classGroupId && $user->role === 'student') {
            $enrollment = ClassEnrollment::where('student_id', $user->id)->first();
            $classGroupId = $enrollment?->class_group_id;
        }

        $query = StudentProfile::query()
            ->join('users', 'student_profiles.user_id', '=', 'users.id')
            ->select('student_profiles.*', 'users.name as student_name', 'users.email as student_email');

        if ($classGroupId) {
            $classStudentIds = ClassEnrollment::where('class_group_id', $classGroupId)
                ->pluck('student_id');
            $query->whereIn('student_profiles.user_id', $classStudentIds);
        }

        $leaderboard = $query->orderByDesc('student_profiles.xp_points')
            ->orderBy('student_profiles.id')
            ->take(20)
            ->get()
            ->map(function ($row, $index) use ($user) {
                $levelProgress = GamificationService::getLevelProgress($row->xp_points ?? 0);
                $badges = is_string($row->badges) ? json_decode($row->badges, true) : ($row->badges ?? []);

                return [
                    'rank' => $index + 1,
                    'student_id' => $row->user_id,
                    'name' => $row->student_name,
                    'nis' => $row->nis,
                    'xp_points' => $row->xp_points ?? 0,
                    'level' => $levelProgress['level'],
                    'level_title' => $levelProgress['title'],
                    'level_icon' => $levelProgress['icon'],
                    'badges_count' => count($badges),
                    'is_current_user' => $row->user_id === $user->id,
                ];
            });

        $classGroup = $classGroupId ? ClassGroup::find($classGroupId) : null;

        return response()->json([
            'class_group' => $classGroup ? ['id' => $classGroup->id, 'name' => $classGroup->name] : null,
            'leaderboard' => $leaderboard,
        ]);
    }

    /**
     * Sinkronisasi ulang XP siswa (hitung otomatis dari database aktual).
     */
    public function sync(Request $request): JsonResponse
    {
        $user = $request->user();
        $studentId = $request->input('student_id', $user->id);

        if ($studentId !== $user->id && !in_array($user->role, ['admin', 'teacher'])) {
            return response()->json(['message' => 'Akses ditolak.'], 403);
        }

        $result = $this->gamificationService->syncStudentGamification($studentId);

        return response()->json([
            'message' => 'Gamifikasi dan perolehan XP berhasil disinkronkan.',
            'data' => $result,
        ]);
    }

    /**
     * Guru atau Admin memberikan bonus XP khusus kepada siswa (apresiasi kelas).
     */
    public function award(Request $request): JsonResponse
    {
        $user = $request->user();
        if (!in_array($user->role, ['admin', 'teacher'])) {
            return response()->json(['message' => 'Hanya guru atau admin yang dapat memberikan bonus apresiasi XP.'], 403);
        }

        $validated = $request->validate([
            'student_id' => 'required|exists:users,id',
            'points' => 'required|integer|min:5|max:500',
            'title' => 'required|string|max:255',
        ]);

        $result = $this->gamificationService->awardXp(
            $validated['student_id'],
            $validated['points'],
            'teacher_bonus',
            "Apresiasi Guru: {$validated['title']} (diberikan oleh {$user->name})"
        );

        return response()->json([
            'message' => "Berhasil memberikan +{$validated['points']} XP kepada siswa.",
            'data' => $result,
        ]);
    }
}
