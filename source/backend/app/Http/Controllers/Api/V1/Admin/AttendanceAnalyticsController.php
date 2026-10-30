<?php
namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\AcademicYear;
use App\Models\AttendanceRecord;
use App\Models\AttendanceSession;
use App\Models\ClassEnrollment;
use App\Models\ClassGroup;
use App\Models\Subject;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AttendanceAnalyticsController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $schoolId = (int) $request->user()->school_id;

        // Base sessions query for this school
        $allSessionIds = AttendanceSession::where('school_id', $schoolId)->pluck('id');
        $today = now()->startOfDay();

        $todayRecords = AttendanceRecord::whereIn('attendance_session_id', $allSessionIds)
            ->where('created_at', '>=', $today)
            ->get();
        $monthRecords = AttendanceRecord::whereIn('attendance_session_id', $allSessionIds)
            ->where('created_at', '>=', now()->startOfMonth())
            ->get();

        $summaryHelper = function ($set) {
            return [
                'records' => $set->count(),
                'present' => $set->where('status', 'present')->count(),
                'late' => $set->where('status', 'late')->count(),
                'sick' => $set->where('status', 'sick')->count(),
                'permission' => $set->where('status', 'permission')->count(),
                'absent' => $set->where('status', 'absent')->count(),
                'dispensation' => $set->where('status', 'dispensation')->count(),
            ];
        };

        // Filtered sessions query
        $sessionsQuery = AttendanceSession::where('school_id', $schoolId)
            ->with([
                'classroom.teachingAssignment.subject:id,code,name',
                'classroom.teachingAssignment.classGroup:id,name',
                'creator:id,name,role',
                'records:id,attendance_session_id,status',
            ])
            ->withCount('records');

        if ($classGroupId = $request->input('class_group_id')) {
            $sessionsQuery->whereHas('classroom.teachingAssignment', fn ($q) => $q->where('class_group_id', $classGroupId));
        }

        if ($subjectId = $request->input('subject_id')) {
            $sessionsQuery->whereHas('classroom.teachingAssignment', fn ($q) => $q->where('subject_id', $subjectId));
        }

        if ($status = $request->input('status')) {
            if ($status !== 'all') {
                $sessionsQuery->where('status', $status);
            }
        }

        if ($fromDate = $request->input('from_date')) {
            $sessionsQuery->whereDate('opens_at', '>=', $fromDate);
        }

        if ($toDate = $request->input('to_date')) {
            $sessionsQuery->whereDate('opens_at', '<=', $toDate);
        }

        if ($search = trim((string) $request->input('search'))) {
            $sessionsQuery->where(function ($q) use ($search) {
                $q->where('title', 'like', "%{$search}%")
                    ->orWhereHas('classroom.teachingAssignment.subject', fn ($s) => $s->where('name', 'like', "%{$search}%")->orWhere('code', 'like', "%{$search}%"))
                    ->orWhereHas('classroom.teachingAssignment.classGroup', fn ($c) => $c->where('name', 'like', "%{$search}%"))
                    ->orWhereHas('creator', fn ($u) => $u->where('name', 'like', "%{$search}%"));
            });
        }

        $sessions = $sessionsQuery->latest('opens_at')->limit(120)->get()->map(function ($s) {
            $records = $s->records;
            return [
                'id' => $s->id,
                'title' => $s->title,
                'status' => $s->status,
                'opens_at' => $s->opens_at,
                'closes_at' => $s->closes_at,
                'late_after' => $s->late_after,
                'allow_manual' => (bool) $s->allow_manual,
                'require_dynamic_qr' => (bool) $s->require_dynamic_qr,
                'require_selfie' => (bool) $s->require_selfie,
                'records_count' => $s->records_count,
                'creator' => $s->creator ? ['id' => $s->creator->id, 'name' => $s->creator->name] : null,
                'classroom' => $s->classroom ? [
                    'id' => $s->classroom->id,
                    'title' => $s->classroom->title,
                    'subject' => $s->classroom->teachingAssignment?->subject,
                    'class_group' => $s->classroom->teachingAssignment?->classGroup,
                    'teaching_assignment' => [
                        'subject' => $s->classroom->teachingAssignment?->subject,
                        'class_group' => $s->classroom->teachingAssignment?->classGroup,
                    ],
                ] : null,
                'breakdown' => [
                    'present' => $records->where('status', 'present')->count(),
                    'late' => $records->where('status', 'late')->count(),
                    'sick' => $records->where('status', 'sick')->count(),
                    'permission' => $records->where('status', 'permission')->count(),
                    'absent' => $records->where('status', 'absent')->count(),
                    'dispensation' => $records->where('status', 'dispensation')->count(),
                ],
            ];
        });

        // Student Recap Query
        $studentsQuery = User::where('school_id', $schoolId)
            ->where('role', 'student')
            ->where('status', 'active')
            ->with([
                'studentProfile:id,user_id,nis,nisn,phone,parent_name,parent_phone',
                'classEnrollments' => fn ($e) => $e->where('status', 'active')->with('classGroup:id,name'),
            ]);

        if ($classGroupId = $request->input('class_group_id')) {
            $studentsQuery->whereHas('classEnrollments', fn ($q) => $q->where('class_group_id', $classGroupId)->where('status', 'active'));
        }

        $students = $studentsQuery->orderBy('name')->get();

        // Preload student records
        $allStudentIds = $students->pluck('id');
        $allRecords = AttendanceRecord::whereIn('student_id', $allStudentIds)
            ->whereIn('attendance_session_id', $allSessionIds)
            ->get()
            ->groupBy('student_id');

        // Total sessions per class group
        $sessionsCountByClassGroup = AttendanceSession::where('school_id', $schoolId)
            ->whereNotNull('classroom_id')
            ->with('classroom.teachingAssignment:id,class_group_id')
            ->get()
            ->groupBy(fn ($s) => $s->classroom?->teachingAssignment?->class_group_id ?? 0)
            ->map(fn ($group) => $group->count());

        $studentRecap = $students->map(function ($stu) use ($allRecords, $sessionsCountByClassGroup) {
            $records = $allRecords->get($stu->id, collect());
            $activeEnrollment = $stu->classEnrollments->first();
            $classGroupId = $activeEnrollment?->class_group_id ?? 0;
            $classGroupName = $activeEnrollment?->classGroup?->name ?? 'Belum ada kelas';

            $totalClassSessions = $sessionsCountByClassGroup->get($classGroupId, 0);
            $totalRecorded = $records->count();
            $totalExpected = max($totalClassSessions, $totalRecorded);

            $present = $records->where('status', 'present')->count();
            $late = $records->where('status', 'late')->count();
            $sick = $records->where('status', 'sick')->count();
            $permission = $records->where('status', 'permission')->count();
            $absent = $records->where('status', 'absent')->count();
            $dispensation = $records->where('status', 'dispensation')->count();

            $attended = $present + $late;
            $attendancePercentage = $totalExpected > 0 ? (int) round(($attended / $totalExpected) * 100) : 100;
            $isAtRisk = ($absent >= 3) || ($totalExpected >= 4 && $attendancePercentage < 75);

            return [
                'id' => $stu->id,
                'name' => $stu->name,
                'username' => $stu->username,
                'email' => $stu->email,
                'nis' => $stu->studentProfile?->nis ?? '—',
                'nisn' => $stu->studentProfile?->nisn ?? '—',
                'phone' => $stu->phone ?? $stu->studentProfile?->phone ?? null,
                'parent_name' => $stu->studentProfile?->parent_name ?? null,
                'parent_phone' => $stu->studentProfile?->parent_phone ?? null,
                'class_group_id' => $classGroupId,
                'class_group_name' => $classGroupName,
                'total_sessions' => $totalExpected,
                'present' => $present,
                'late' => $late,
                'sick' => $sick,
                'permission' => $permission,
                'absent' => $absent,
                'dispensation' => $dispensation,
                'attendance_percentage' => $attendancePercentage,
                'is_at_risk' => $isAtRisk,
            ];
        });

        // Filter Options
        $classGroups = ClassGroup::where('school_id', $schoolId)
            ->orderBy('grade_level')
            ->orderBy('name')
            ->get(['id', 'name', 'grade_level']);

        $subjects = Subject::where('school_id', $schoolId)
            ->orderBy('name')
            ->get(['id', 'code', 'name']);

        $academicYears = AcademicYear::where('school_id', $schoolId)
            ->orderByDesc('starts_on')
            ->get(['id', 'name']);

        return response()->json([
            'data' => [
                'today' => $summaryHelper($todayRecords),
                'month' => $summaryHelper($monthRecords),
                'sessions_total' => $allSessionIds->count(),
                'latest_sessions' => $sessions,
                'student_recap' => $studentRecap,
                'filter_options' => [
                    'class_groups' => $classGroups,
                    'subjects' => $subjects,
                    'academic_years' => $academicYears,
                ],
            ],
        ]);
    }

    public function showSession(Request $request, int $id): JsonResponse
    {
        $schoolId = (int) $request->user()->school_id;
        $session = AttendanceSession::where('school_id', $schoolId)
            ->with([
                'classroom.teachingAssignment.subject:id,code,name',
                'classroom.teachingAssignment.classGroup:id,name',
                'creator:id,name,role',
            ])
            ->findOrFail($id);

        $classGroupId = $session->classroom?->teachingAssignment?->class_group_id;

        $students = ClassEnrollment::where('class_group_id', $classGroupId)
            ->where('status', 'active')
            ->with([
                'student:id,name,username,email',
                'student.studentProfile:id,user_id,nis,nisn,phone,parent_name,parent_phone',
            ])
            ->get()
            ->map(fn ($e) => $e->student)
            ->filter();

        $records = AttendanceRecord::where('attendance_session_id', $session->id)
            ->with(['verifier:id,name'])
            ->get()
            ->keyBy('student_id');

        $roster = $students->map(function ($stu) use ($records) {
            $record = $records->get($stu->id);
            return [
                'student' => [
                    'id' => $stu->id,
                    'name' => $stu->name,
                    'username' => $stu->username,
                    'email' => $stu->email,
                    'phone' => $stu->phone ?? $stu->studentProfile?->phone,
                    'parent_name' => $stu->studentProfile?->parent_name,
                    'parent_phone' => $stu->studentProfile?->parent_phone,
                    'nis' => $stu->studentProfile?->nis ?? '—',
                ],
                'record' => $record ? [
                    'id' => $record->id,
                    'status' => $record->status,
                    'method' => $record->method,
                    'checked_in_at' => $record->checked_in_at,
                    'note' => $record->note,
                    'selfie_path' => $record->selfie_path,
                    'distance_meters' => $record->distance_meters,
                    'verified_by' => $record->verifier?->name,
                ] : null,
            ];
        })->values();

        $summary = [
            'total' => $students->count(),
            'present' => $records->where('status', 'present')->count(),
            'late' => $records->where('status', 'late')->count(),
            'sick' => $records->where('status', 'sick')->count(),
            'permission' => $records->where('status', 'permission')->count(),
            'absent' => $records->where('status', 'absent')->count(),
            'dispensation' => $records->where('status', 'dispensation')->count(),
            'unrecorded' => max(0, $students->count() - $records->count()),
        ];

        return response()->json([
            'data' => [
                'session' => $session,
                'roster' => $roster,
                'summary' => $summary,
            ],
        ]);
    }

    public function updateRecord(Request $request, int $sessionId): JsonResponse
    {
        $schoolId = (int) $request->user()->school_id;
        $session = AttendanceSession::where('school_id', $schoolId)->findOrFail($sessionId);

        $data = $request->validate([
            'student_id' => 'required|integer',
            'status' => 'required|in:present,late,sick,permission,absent,dispensation',
            'note' => 'nullable|string|max:1000',
        ]);

        $record = AttendanceRecord::updateOrCreate(
            [
                'attendance_session_id' => $session->id,
                'student_id' => $data['student_id'],
            ],
            [
                'status' => $data['status'],
                'method' => 'manual',
                'checked_in_at' => in_array($data['status'], ['present', 'late']) ? now() : null,
                'verified_by' => $request->user()->id,
                'note' => $data['note'] ?? 'Diperbarui oleh Administrator',
            ]
        );

        return response()->json([
            'data' => $record->load('verifier:id,name'),
            'message' => 'Presensi siswa berhasil diperbarui.',
        ]);
    }

    public function studentHistory(Request $request, int $studentId): JsonResponse
    {
        $schoolId = (int) $request->user()->school_id;
        $student = User::where('school_id', $schoolId)
            ->where('role', 'student')
            ->with([
                'studentProfile',
                'classEnrollments' => fn ($e) => $e->where('status', 'active')->with('classGroup:id,name'),
            ])
            ->findOrFail($studentId);

        $classEnrollment = $student->classEnrollments->first();
        $classGroupId = $classEnrollment?->class_group_id;

        // All sessions for this student's class group
        $sessions = AttendanceSession::where('school_id', $schoolId)
            ->whereHas('classroom.teachingAssignment', fn ($q) => $q->where('class_group_id', $classGroupId))
            ->with([
                'classroom.teachingAssignment.subject:id,code,name',
                'classroom.teachingAssignment.classGroup:id,name',
                'creator:id,name',
            ])
            ->latest('opens_at')
            ->get();

        $sessionIds = $sessions->pluck('id');
        $records = AttendanceRecord::where('student_id', $student->id)
            ->whereIn('attendance_session_id', $sessionIds)
            ->get()
            ->keyBy('attendance_session_id');

        $history = $sessions->map(function ($s) use ($records) {
            $rec = $records->get($s->id);
            return [
                'session_id' => $s->id,
                'session_title' => $s->title,
                'opens_at' => $s->opens_at,
                'status' => $rec?->status ?? ($s->status === 'closed' ? 'absent' : 'unrecorded'),
                'method' => $rec?->method ?? '-',
                'checked_in_at' => $rec?->checked_in_at,
                'note' => $rec?->note,
                'subject_name' => $s->classroom?->teachingAssignment?->subject?->name ?? 'Mata Pelajaran',
                'subject_code' => $s->classroom?->teachingAssignment?->subject?->code ?? '-',
                'teacher_name' => $s->creator?->name ?? 'Guru Pengampu',
                'class_group_name' => $s->classroom?->teachingAssignment?->classGroup?->name ?? '-',
            ];
        });

        $totalSessions = $sessions->count();
        $present = $history->where('status', 'present')->count();
        $late = $history->where('status', 'late')->count();
        $sick = $history->where('status', 'sick')->count();
        $permission = $history->where('status', 'permission')->count();
        $absent = $history->where('status', 'absent')->count();
        $dispensation = $history->where('status', 'dispensation')->count();
        $attended = $present + $late;
        $attendancePercentage = $totalSessions > 0 ? (int) round(($attended / $totalSessions) * 100) : 100;

        return response()->json([
            'data' => [
                'student' => [
                    'id' => $student->id,
                    'name' => $student->name,
                    'username' => $student->username,
                    'email' => $student->email,
                    'phone' => $student->phone ?? $student->studentProfile?->phone,
                    'nis' => $student->studentProfile?->nis ?? '—',
                    'nisn' => $student->studentProfile?->nisn ?? '—',
                    'parent_name' => $student->studentProfile?->parent_name,
                    'parent_phone' => $student->studentProfile?->parent_phone,
                    'class_group_name' => $classEnrollment?->classGroup?->name ?? 'Belum ada kelas',
                ],
                'summary' => [
                    'total_sessions' => $totalSessions,
                    'present' => $present,
                    'late' => $late,
                    'sick' => $sick,
                    'permission' => $permission,
                    'absent' => $absent,
                    'dispensation' => $dispensation,
                    'attendance_percentage' => $attendancePercentage,
                    'is_at_risk' => ($absent >= 3) || ($totalSessions >= 4 && $attendancePercentage < 75),
                ],
                'history' => $history,
            ],
        ]);
    }
}

