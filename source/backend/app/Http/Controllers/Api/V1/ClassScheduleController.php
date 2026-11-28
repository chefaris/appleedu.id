<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\ClassEnrollment;
use App\Models\ClassGroup;
use App\Models\ClassSchedule;
use App\Models\Subject;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ClassScheduleController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $query = ClassSchedule::with([
            'classGroup:id,name,grade_level',
            'subject:id,name,code',
            'teacher:id,name,email',
        ]);

        if ($user->role === 'student') {
            $enrollment = ClassEnrollment::where('student_id', $user->id)
                ->where('status', 'active')
                ->first() ?: ClassEnrollment::where('student_id', $user->id)->first();

            if ($enrollment) {
                $query->where('class_group_id', $enrollment->class_group_id);
            } else {
                return response()->json(['data' => []]);
            }
        } elseif ($user->role === 'teacher') {
            if ($request->filled('view_all') && $request->boolean('view_all')) {
                if ($request->filled('class_group_id')) {
                    $query->where('class_group_id', $request->query('class_group_id'));
                }
            } else {
                $query->where('teacher_id', $user->id);
            }
        } elseif ($user->role === 'admin') {
            if ($request->filled('class_group_id')) {
                $query->where('class_group_id', $request->query('class_group_id'));
            }
            if ($request->filled('teacher_id')) {
                $query->where('teacher_id', $request->query('teacher_id'));
            }
        }

        if ($request->filled('day_of_week')) {
            $query->where('day_of_week', (int) $request->query('day_of_week'));
        }

        $schedules = $query->orderBy('day_of_week')
            ->orderBy('start_time')
            ->get();

        return response()->json([
            'data' => $schedules,
        ]);
    }

    public function options(Request $request): JsonResponse
    {
        $classGroups = ClassGroup::with('homeroomTeacher.teacherProfile')
            ->select('id', 'name', 'grade_level', 'homeroom_teacher_id')
            ->orderBy('grade_level')
            ->orderBy('name')
            ->get();

        $subjects = Subject::select('id', 'name', 'code')
            ->orderBy('name')
            ->get();

        $teachers = User::where('role', 'teacher')
            ->select('id', 'name', 'email')
            ->orderBy('name')
            ->get();

        $teachingAssignments = \App\Models\TeachingAssignment::select('id', 'class_group_id', 'subject_id', 'teacher_id')->get();

        return response()->json([
            'data' => [
                'class_groups' => $classGroups,
                'subjects' => $subjects,
                'teachers' => $teachers,
                'teaching_assignments' => $teachingAssignments,
            ],
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        if ($request->user()->role !== 'admin') {
            return response()->json(['message' => 'Hanya admin yang dapat mengelola jadwal pelajaran.'], 403);
        }

        $validated = $request->validate([
            'class_group_id' => 'required|exists:class_groups,id',
            'subject_id' => 'required|exists:subjects,id',
            'teacher_id' => 'required|exists:users,id',
            'day_of_week' => 'required|integer|between:1,7',
            'start_time' => ['required', 'regex:/^([01]\d|2[0-3]):[0-5]\d$/'],
            'end_time' => ['required', 'regex:/^([01]\d|2[0-3]):[0-5]\d$/', 'after:start_time'],
            'room' => 'nullable|string|max:100',
            'notes' => 'nullable|string|max:255',
        ]);

        $start = $validated['start_time'];
        $end = $validated['end_time'];

        // Cek konflik guru di hari & jam yang sama
        $teacherConflict = ClassSchedule::where('teacher_id', $validated['teacher_id'])
            ->where('day_of_week', $validated['day_of_week'])
            ->where(function ($q) use ($start, $end) {
                $q->where(fn($sub) => $sub->where('start_time', '<', $end)->where('end_time', '>', $start));
            })
            ->with(['classGroup', 'subject', 'teacher'])
            ->first();

        if ($teacherConflict) {
            return response()->json([
                'message' => "Konflik Jadwal Guru: {$teacherConflict->teacher->name} sudah memiliki jadwal mengajar mapel {$teacherConflict->subject->name} di kelas {$teacherConflict->classGroup->name} pukul {$teacherConflict->start_time} - {$teacherConflict->end_time}.",
            ], 422);
        }

        // Cek konflik rombel / kelas di hari & jam yang sama
        $classConflict = ClassSchedule::where('class_group_id', $validated['class_group_id'])
            ->where('day_of_week', $validated['day_of_week'])
            ->where(function ($q) use ($start, $end) {
                $q->where(fn($sub) => $sub->where('start_time', '<', $end)->where('end_time', '>', $start));
            })
            ->with(['classGroup', 'subject'])
            ->first();

        if ($classConflict) {
            return response()->json([
                'message' => "Konflik Jadwal Kelas: Rombel {$classConflict->classGroup->name} sudah memiliki jadwal mapel {$classConflict->subject->name} pada pukul {$classConflict->start_time} - {$classConflict->end_time}.",
            ], 422);
        }

        $schedule = ClassSchedule::create([
            'school_id' => $request->user()->school_id,
            'class_group_id' => $validated['class_group_id'],
            'subject_id' => $validated['subject_id'],
            'teacher_id' => $validated['teacher_id'],
            'day_of_week' => $validated['day_of_week'],
            'start_time' => $validated['start_time'],
            'end_time' => $validated['end_time'],
            'room' => $validated['room'] ?? null,
            'notes' => $validated['notes'] ?? null,
        ]);

        $schedule->load(['classGroup:id,name,grade_level', 'subject:id,name,code', 'teacher:id,name,email']);

        return response()->json([
            'data' => $schedule,
            'message' => 'Jadwal pelajaran berhasil ditambahkan.',
        ], 201);
    }

    public function bulkImport(Request $request): JsonResponse
    {
        if ($request->user()->role !== 'admin') {
            return response()->json(['message' => 'Hanya admin yang dapat mengimpor jadwal pelajaran.'], 403);
        }

        $validated = $request->validate([
            'items' => 'required|array|min:1',
            'items.*.class_group_id' => 'nullable|integer',
            'items.*.class_group_name' => 'nullable|string',
            'items.*.subject_id' => 'nullable|integer',
            'items.*.subject_name' => 'nullable|string',
            'items.*.teacher_id' => 'nullable|integer',
            'items.*.teacher_name' => 'nullable|string',
            'items.*.day_of_week' => 'required',
            'items.*.start_time' => 'required|string',
            'items.*.end_time' => 'required|string',
            'items.*.room' => 'nullable|string',
            'items.*.notes' => 'nullable|string',
        ]);

        $imported = [];
        $skipped = [];

        // Preload maps for quick lookup
        $classMap = ClassGroup::all()->keyBy(fn($c) => strtolower(trim($c->name)));
        $subjectMap = Subject::all()->keyBy(fn($s) => strtolower(trim($s->name)));
        $subjectCodeMap = Subject::all()->keyBy(fn($s) => strtolower(trim($s->code)));
        $teacherMap = User::where('role', 'teacher')->get()->keyBy(fn($t) => strtolower(trim($t->name)));
        $teacherEmailMap = User::where('role', 'teacher')->get()->keyBy(fn($t) => strtolower(trim($t->email)));

        $dayMap = [
            'senin' => 1, '1' => 1,
            'selasa' => 2, '2' => 2,
            'rabu' => 3, '3' => 3,
            'kamis' => 4, '4' => 4,
            'jumat' => 5, '5' => 5,
            'sabtu' => 6, '6' => 6,
            'minggu' => 7, '7' => 7,
        ];

        DB::transaction(function () use ($validated, $request, $classMap, $subjectMap, $subjectCodeMap, $teacherMap, $teacherEmailMap, $dayMap, &$imported, &$skipped) {
            foreach ($validated['items'] as $index => $row) {
                // Resolve Class Group
                $classId = $row['class_group_id'] ?? null;
                if (!$classId && !empty($row['class_group_name'])) {
                    $key = strtolower(trim($row['class_group_name']));
                    $classId = $classMap->get($key)?->id;
                }

                // Resolve Subject
                $subjectId = $row['subject_id'] ?? null;
                if (!$subjectId && !empty($row['subject_name'])) {
                    $key = strtolower(trim($row['subject_name']));
                    $subjectId = $subjectCodeMap->get($key)?->id ?? $subjectMap->get($key)?->id;
                }

                // Resolve Teacher
                $teacherId = $row['teacher_id'] ?? null;
                if (!$teacherId && !empty($row['teacher_name'])) {
                    $key = strtolower(trim($row['teacher_name']));
                    $teacherId = $teacherEmailMap->get($key)?->id ?? $teacherMap->get($key)?->id;
                }

                // Resolve Day
                $rawDay = strtolower(trim((string) $row['day_of_week']));
                $dayOfWeek = $dayMap[$rawDay] ?? (is_numeric($rawDay) ? (int) $rawDay : 1);

                if (!$classId || !$subjectId || !$teacherId) {
                    $skipped[] = [
                        'row' => $index + 1,
                        'reason' => 'Data rombel, mata pelajaran, atau guru tidak ditemukan di sistem.',
                        'data' => $row,
                    ];
                    continue;
                }

                $startTime = trim($row['start_time']);
                $endTime = trim($row['end_time']);

                // Ensure format HH:mm
                if (strlen($startTime) === 5) $startTime .= ':00';
                if (strlen($endTime) === 5) $endTime .= ':00';

                // Check conflict: Teacher
                $teacherConflict = ClassSchedule::where('teacher_id', $teacherId)
                    ->where('day_of_week', $dayOfWeek)
                    ->where(function ($q) use ($startTime, $endTime) {
                        $q->where(fn($sub) => $sub->where('start_time', '<', $endTime)->where('end_time', '>', $startTime));
                    })
                    ->first();

                if ($teacherConflict) {
                    $skipped[] = [
                        'row' => $index + 1,
                        'reason' => "Konflik guru: Guru sudah memiliki jadwal lain pada hari yang sama pukul {$teacherConflict->start_time}-{$teacherConflict->end_time}.",
                        'data' => $row,
                    ];
                    continue;
                }

                // Check conflict: Class
                $classConflict = ClassSchedule::where('class_group_id', $classId)
                    ->where('day_of_week', $dayOfWeek)
                    ->where(function ($q) use ($startTime, $endTime) {
                        $q->where(fn($sub) => $sub->where('start_time', '<', $endTime)->where('end_time', '>', $startTime));
                    })
                    ->first();

                if ($classConflict) {
                    $skipped[] = [
                        'row' => $index + 1,
                        'reason' => "Konflik rombel: Rombel sudah memiliki mapel lain di jam {$classConflict->start_time}-{$classConflict->end_time}.",
                        'data' => $row,
                    ];
                    continue;
                }

                $schedule = ClassSchedule::create([
                    'school_id' => $request->user()->school_id,
                    'class_group_id' => $classId,
                    'subject_id' => $subjectId,
                    'teacher_id' => $teacherId,
                    'day_of_week' => $dayOfWeek,
                    'start_time' => substr($startTime, 0, 5),
                    'end_time' => substr($endTime, 0, 5),
                    'room' => $row['room'] ?? null,
                    'notes' => $row['notes'] ?? null,
                ]);

                $imported[] = $schedule->id;
            }
        });

        return response()->json([
            'message' => 'Impor jadwal pelajaran selesai.',
            'imported_count' => count($imported),
            'skipped_count' => count($skipped),
            'skipped' => $skipped,
        ]);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        if ($request->user()->role !== 'admin') {
            return response()->json(['message' => 'Hanya admin yang dapat mengelola jadwal pelajaran.'], 403);
        }

        $schedule = ClassSchedule::findOrFail($id);

        $validated = $request->validate([
            'class_group_id' => 'required|exists:class_groups,id',
            'subject_id' => 'required|exists:subjects,id',
            'teacher_id' => 'required|exists:users,id',
            'day_of_week' => 'required|integer|between:1,7',
            'start_time' => ['required', 'regex:/^([01]\d|2[0-3]):[0-5]\d$/'],
            'end_time' => ['required', 'regex:/^([01]\d|2[0-3]):[0-5]\d$/', 'after:start_time'],
            'room' => 'nullable|string|max:100',
            'notes' => 'nullable|string|max:255',
        ]);

        $start = $validated['start_time'];
        $end = $validated['end_time'];

        $teacherConflict = ClassSchedule::where('id', '!=', $id)
            ->where('teacher_id', $validated['teacher_id'])
            ->where('day_of_week', $validated['day_of_week'])
            ->where(function ($q) use ($start, $end) {
                $q->where(fn($sub) => $sub->where('start_time', '<', $end)->where('end_time', '>', $start));
            })
            ->with(['classGroup', 'subject', 'teacher'])
            ->first();

        if ($teacherConflict) {
            return response()->json([
                'message' => "Konflik Jadwal Guru: {$teacherConflict->teacher->name} sudah memiliki jadwal mengajar mapel {$teacherConflict->subject->name} di kelas {$teacherConflict->classGroup->name} pukul {$teacherConflict->start_time} - {$teacherConflict->end_time}.",
            ], 422);
        }

        $classConflict = ClassSchedule::where('id', '!=', $id)
            ->where('class_group_id', $validated['class_group_id'])
            ->where('day_of_week', $validated['day_of_week'])
            ->where(function ($q) use ($start, $end) {
                $q->where(fn($sub) => $sub->where('start_time', '<', $end)->where('end_time', '>', $start));
            })
            ->with(['classGroup', 'subject'])
            ->first();

        if ($classConflict) {
            return response()->json([
                'message' => "Konflik Jadwal Kelas: Rombel {$classConflict->classGroup->name} sudah memiliki jadwal mapel {$classConflict->subject->name} pada pukul {$classConflict->start_time} - {$classConflict->end_time}.",
            ], 422);
        }

        $schedule->update($validated);
        $schedule->load(['classGroup:id,name,grade_level', 'subject:id,name,code', 'teacher:id,name,email']);

        return response()->json([
            'data' => $schedule,
            'message' => 'Jadwal pelajaran berhasil diperbarui.',
        ]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        if ($request->user()->role !== 'admin') {
            return response()->json(['message' => 'Hanya admin yang dapat mengelola jadwal pelajaran.'], 403);
        }

        $schedule = ClassSchedule::findOrFail($id);
        $schedule->delete();

        return response()->json([
            'message' => 'Jadwal pelajaran berhasil dihapus.',
        ]);
    }
}
