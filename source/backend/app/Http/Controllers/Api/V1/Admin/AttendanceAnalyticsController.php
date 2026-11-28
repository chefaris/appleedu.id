<?php
namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\AttendanceRecord;
use App\Models\AttendanceSession;
use App\Models\ClassEnrollment;
use App\Models\ClassGroup;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AttendanceAnalyticsController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $schoolId = $request->user()->school_id;
        $period = $request->query('period', 'all'); // 'today', 'week', 'month', 'all'
        $classGroupId = $request->query('class_group_id');
        if ($classGroupId === 'all' || !$classGroupId) {
            $classGroupId = null;
        }

        // All classes for the school (for filter dropdown)
        $allClassesList = ClassGroup::where('school_id', $schoolId)
            ->where('is_active', true)
            ->select('id', 'name', 'grade_level')
            ->orderBy('name')
            ->get();

        $sessionQuery = AttendanceSession::where('school_id', $schoolId);
        if ($classGroupId) {
            $sessionQuery->whereHas('classroom.teachingAssignment', fn($q) => $q->where('class_group_id', $classGroupId));
        }
        $sessionIds = (clone $sessionQuery)->pluck('id');

        $summaryHelper = function ($records) {
            $total = $records->count();
            $present = $records->where('status', 'present')->count();
            $late = $records->where('status', 'late')->count();
            $sick = $records->where('status', 'sick')->count();
            $permission = $records->where('status', 'permission')->count();
            $absent = $records->where('status', 'absent')->count();
            $dispensation = $records->where('status', 'dispensation')->count();
            $rate = $total > 0 ? round((($present + $late) / $total) * 100, 1) : 0;

            return [
                'records' => $total,
                'present' => $present,
                'late' => $late,
                'sick' => $sick,
                'permission' => $permission,
                'absent' => $absent,
                'dispensation' => $dispensation,
                'presence_rate' => $rate,
            ];
        };

        // All records for this query (filtered by class_group_id if provided)
        $allRecords = AttendanceRecord::whereIn('attendance_session_id', $sessionIds)->get();

        // Specific time periods
        $todayRecords = $allRecords->filter(fn($r) => $r->created_at >= now()->startOfDay());
        $monthRecords = $allRecords->filter(fn($r) => $r->created_at >= now()->startOfMonth());
        $weekRecords = $allRecords->filter(fn($r) => $r->created_at >= now()->startOfWeek());

        // Active filter selection
        $selectedRecords = match ($period) {
            'today' => $todayRecords,
            'week' => $weekRecords,
            'month' => $monthRecords,
            default => $allRecords,
        };

        // Rekap per Kelas / Rombel
        $classGroupsQuery = ClassGroup::where('school_id', $schoolId)->where('is_active', true);
        if ($classGroupId) {
            $classGroupsQuery->where('id', $classGroupId);
        }
        $classGroups = $classGroupsQuery
            ->withCount(['enrollments as active_students_count' => fn($q) => $q->where('status', 'active')])
            ->get();

        // Map records by class_group_id
        $sessionsWithClass = AttendanceSession::where('school_id', $schoolId)
            ->with('classroom.teachingAssignment:id,class_group_id')
            ->get()
            ->keyBy('id');

        $classSummaries = $classGroups->map(function ($cg) use ($selectedRecords, $sessionsWithClass) {
            $cgRecords = $selectedRecords->filter(function ($rec) use ($cg, $sessionsWithClass) {
                $sess = $sessionsWithClass->get($rec->attendance_session_id);
                return $sess?->classroom?->teachingAssignment?->class_group_id == $cg->id;
            });

            $total = $cgRecords->count();
            $present = $cgRecords->where('status', 'present')->count();
            $late = $cgRecords->where('status', 'late')->count();
            $absent = $cgRecords->where('status', 'absent')->count();
            $sick = $cgRecords->where('status', 'sick')->count();
            $permission = $cgRecords->where('status', 'permission')->count();
            $dispensation = $cgRecords->where('status', 'dispensation')->count();
            $rate = $total > 0 ? round((($present + $late) / $total) * 100, 1) : 0;

            return [
                'id' => $cg->id,
                'name' => $cg->name,
                'grade_level' => $cg->grade_level,
                'total_students' => $cg->active_students_count,
                'records' => $total,
                'present' => $present,
                'late' => $late,
                'absent' => $absent,
                'sick' => $sick,
                'permission' => $permission,
                'dispensation' => $dispensation,
                'presence_rate' => $rate,
            ];
        });

        // Siswa Perlu Perhatian (Top Alpa & Terlambat)
        $atRiskStudentIds = $allRecords->whereIn('status', ['absent', 'late'])
            ->groupBy('student_id')
            ->map(fn($group) => [
                'student_id' => $group->first()->student_id,
                'absent_count' => $group->where('status', 'absent')->count(),
                'late_count' => $group->where('status', 'late')->count(),
                'total_issues' => $group->count(),
            ])
            ->sortByDesc('absent_count')
            ->take(5);

        $studentsData = User::whereIn('id', $atRiskStudentIds->keys())
            ->get()
            ->keyBy('id');

        $enrollments = ClassEnrollment::whereIn('student_id', $atRiskStudentIds->keys())
            ->where('status', 'active')
            ->with('classGroup:id,name')
            ->get()
            ->keyBy('student_id');

        $atRiskStudents = $atRiskStudentIds->values()->map(function ($item) use ($studentsData, $enrollments) {
            $student = $studentsData->get($item['student_id']);
            $className = $enrollments->get($item['student_id'])?->classGroup?->name ?? 'Siswa';
            return [
                'id' => $item['student_id'],
                'name' => $student?->name ?? 'Siswa',
                'username' => $student?->username ?? '',
                'class_name' => $className,
                'absent_count' => $item['absent_count'],
                'late_count' => $item['late_count'],
            ];
        });

        // Latest sessions for this school & selected class
        $latestQuery = AttendanceSession::where('school_id', $schoolId);
        if ($classGroupId) {
            $latestQuery->whereHas('classroom.teachingAssignment', fn($q) => $q->where('class_group_id', $classGroupId));
        }
        $latest = $latestQuery->with([
            'classroom.teachingAssignment.subject:id,code,name',
            'classroom.teachingAssignment.classGroup:id,name',
            'creator:id,name',
        ])
        ->withCount('records')
        ->latest('opens_at')
        ->limit(20)
        ->get();

        return response()->json([
            'data' => [
                'period' => $period,
                'selected_class_id' => $classGroupId ? (int)$classGroupId : null,
                'all_classes' => $allClassesList,
                'selected' => $summaryHelper($selectedRecords),
                'overall' => $summaryHelper($allRecords),
                'today' => $summaryHelper($todayRecords),
                'month' => $summaryHelper($monthRecords),
                'week' => $summaryHelper($weekRecords),
                'sessions_total' => (clone $sessionQuery)->count(),
                'classes' => $classSummaries,
                'at_risk_students' => $atRiskStudents,
                'latest_sessions' => $latest,
            ],
        ]);
    }

    public function sessionDetail(Request $request, int $id): JsonResponse
    {
        $schoolId = $request->user()->school_id;
        $session = AttendanceSession::where('school_id', $schoolId)
            ->with([
                'classroom.teachingAssignment.subject:id,code,name',
                'classroom.teachingAssignment.classGroup:id,name',
                'creator:id,name',
            ])
            ->findOrFail($id);

        $classGroupId = $session->classroom?->teachingAssignment?->class_group_id;
        $students = ClassEnrollment::where('class_group_id', $classGroupId)
            ->where('status', 'active')
            ->with(['student' => fn($q) => $q->select('id', 'name', 'username', 'email')->with('studentProfile:user_id,nis,nisn,gender')])
            ->get()
            ->pluck('student')
            ->filter();

        $records = AttendanceRecord::where('attendance_session_id', $session->id)
            ->get()
            ->keyBy('student_id');

        $roster = $students->map(function ($student) use ($records) {
            $rec = $records->get($student->id);
            return [
                'student' => $student,
                'record' => $rec ? [
                    'id' => $rec->id,
                    'status' => $rec->status,
                    'method' => $rec->method,
                    'checked_in_at' => $rec->checked_in_at,
                    'note' => $rec->note,
                ] : null,
            ];
        });

        $statuses = ['present', 'late', 'sick', 'permission', 'absent', 'dispensation'];
        $summary = ['total' => $records->count()];
        foreach ($statuses as $st) {
            $summary[$st] = $records->where('status', $st)->count();
        }

        return response()->json([
            'data' => [
                'session' => $session,
                'roster' => $roster,
                'summary' => $summary,
            ],
        ]);
    }
}
