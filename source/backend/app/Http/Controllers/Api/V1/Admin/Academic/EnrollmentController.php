<?php

namespace App\Http\Controllers\Api\V1\Admin\Academic;

use App\Http\Controllers\Controller;
use App\Models\ClassEnrollment;
use App\Models\ClassGroup;
use App\Models\User;
use App\Services\AppleEduNotificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class EnrollmentController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $items = ClassEnrollment::with([
            'classGroup:id,name,school_id',
            'student:id,name,username,email,school_id',
        ])
            ->whereHas('classGroup', fn ($query) => $query->where('school_id', $request->user()->school_id))
            ->latest()
            ->get();

        return response()->json(['data' => $items]);
    }

    public function store(Request $request, AppleEduNotificationService $notifications): JsonResponse
    {
        $data = $request->validate([
            'class_group_id' => 'required|integer',
            'student_id' => 'required|integer',
            'enrolled_at' => 'nullable|date',
            'status' => 'nullable|in:active,completed,transferred',
        ]);

        $classGroup = ClassGroup::query()
            ->where('school_id', $request->user()->school_id)
            ->findOrFail($data['class_group_id']);
        $student = User::query()
            ->where('school_id', $request->user()->school_id)
            ->where('role', 'student')
            ->findOrFail($data['student_id']);

        $enrollment = DB::transaction(function () use ($classGroup, $student, $data, $notifications) {
            $enrollment = ClassEnrollment::updateOrCreate(
                ['class_group_id' => $classGroup->id, 'student_id' => $student->id],
                [
                    'enrolled_at' => $data['enrolled_at'] ?? now()->toDateString(),
                    'status' => $data['status'] ?? 'active',
                ],
            );

            if ($enrollment->wasRecentlyCreated && $enrollment->status === 'active') {
                $notifications->notifyClassGroupTeachers(
                    $classGroup,
                    'enrollment',
                    'Siswa baru di '.$classGroup->name,
                    $student->name.' telah dimasukkan ke kelas.',
                    '/teacher/classrooms',
                    ['class_group_id' => $classGroup->id, 'student_id' => $student->id],
                );
            }

            return $enrollment;
        });

        return response()->json([
            'data' => $enrollment->load(['classGroup:id,name', 'student:id,name,username,email']),
        ], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $data = $request->validate([
            'class_group_id' => 'sometimes|integer',
            'student_id' => 'sometimes|integer',
            'enrolled_at' => 'nullable|date',
            'status' => 'required|in:active,completed,transferred',
        ]);

        $enrollment = ClassEnrollment::whereHas(
            'classGroup',
            fn ($query) => $query->where('school_id', $request->user()->school_id),
        )->findOrFail($id);

        if (isset($data['class_group_id'])) {
            $classGroup = ClassGroup::query()
                ->where('school_id', $request->user()->school_id)
                ->findOrFail($data['class_group_id']);
            $enrollment->class_group_id = $classGroup->id;
        }

        if (isset($data['student_id'])) {
            $student = User::query()
                ->where('school_id', $request->user()->school_id)
                ->where('role', 'student')
                ->findOrFail($data['student_id']);
            $enrollment->student_id = $student->id;
        }

        if (array_key_exists('enrolled_at', $data)) {
            $enrollment->enrolled_at = $data['enrolled_at'];
        }

        if (isset($data['status'])) {
            $enrollment->status = $data['status'];
        }

        $enrollment->save();

        return response()->json([
            'data' => $enrollment->load(['classGroup:id,name', 'student:id,name,username,email']),
        ]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $enrollment = ClassEnrollment::whereHas(
            'classGroup',
            fn ($query) => $query->where('school_id', $request->user()->school_id),
        )->findOrFail($id);
        $enrollment->delete();

        return response()->json(null, 204);
    }

    public function bulkPromote(Request $request): JsonResponse
    {
        $data = $request->validate([
            'source_class_group_id' => 'required|integer',
            'action' => 'required|in:promote,graduate',
            'target_class_group_id' => 'required_if:action,promote|nullable|integer|different:source_class_group_id',
            'enrolled_at' => 'nullable|date',
            'mark_previous_completed' => 'nullable|boolean',
        ]);

        $schoolId = $request->user()->school_id;

        $sourceClass = ClassGroup::where('school_id', $schoolId)->findOrFail($data['source_class_group_id']);

        $targetClass = null;
        if ($data['action'] === 'promote') {
            $targetClass = ClassGroup::where('school_id', $schoolId)->findOrFail($data['target_class_group_id']);
        }

        $result = DB::transaction(function () use ($sourceClass, $targetClass, $data) {
            $activeEnrollments = ClassEnrollment::where('class_group_id', $sourceClass->id)
                ->where('status', 'active')
                ->get();

            $count = 0;

            if ($data['action'] === 'graduate') {
                foreach ($activeEnrollments as $enrollment) {
                    $enrollment->status = 'completed';
                    $enrollment->save();
                    $count++;
                }

                return [
                    'message' => "Berhasil meluluskan {$count} siswa dari kelas {$sourceClass->name}. Status diubah menjadi Selesai (Arsip Alumni).",
                    'affected_count' => $count,
                    'action' => 'graduate',
                ];
            }

            // action === 'promote'
            $enrolledAt = $data['enrolled_at'] ?? now()->toDateString();
            $markCompleted = $data['mark_previous_completed'] ?? true;

            foreach ($activeEnrollments as $enrollment) {
                if ($markCompleted) {
                    $enrollment->status = 'completed';
                    $enrollment->save();
                }

                ClassEnrollment::updateOrCreate(
                    [
                        'class_group_id' => $targetClass->id,
                        'student_id' => $enrollment->student_id,
                    ],
                    [
                        'enrolled_at' => $enrolledAt,
                        'status' => 'active',
                    ]
                );

                $count++;
            }

            return [
                'message' => "Berhasil menaikkan {$count} siswa dari {$sourceClass->name} ke {$targetClass->name}.",
                'affected_count' => $count,
                'action' => 'promote',
            ];
        });

        return response()->json($result);
    }
}
