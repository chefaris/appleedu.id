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
            'student:id,name,username,email,phone,school_id',
            'student.studentProfile:id,user_id,nis,phone',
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
        $enrollment = ClassEnrollment::whereHas(
            'classGroup',
            fn ($query) => $query->where('school_id', $request->user()->school_id),
        )->findOrFail($id);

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

        $enrollment->update([
            'class_group_id' => $classGroup->id,
            'student_id' => $student->id,
            'enrolled_at' => $data['enrolled_at'] ?? $enrollment->enrolled_at,
            'status' => $data['status'] ?? $enrollment->status,
        ]);

        return response()->json([
            'data' => $enrollment->fresh()->load(['classGroup:id,name', 'student:id,name,username,email']),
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
}
