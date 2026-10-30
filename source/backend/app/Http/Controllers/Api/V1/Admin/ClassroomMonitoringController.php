<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\AcademicYear;
use App\Models\Assignment;
use App\Models\Classroom;
use App\Models\CourseSection;
use App\Models\LearningMaterial;
use App\Models\Quiz;
use App\Models\Subject;
use App\Models\TeachingAssignment;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ClassroomMonitoringController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $schoolId = (int) $request->user()->school_id;

        $query = Classroom::query()
            ->where('school_id', $schoolId)
            ->with([
                'teachingAssignment.subject:id,code,name',
                'teachingAssignment.classGroup:id,name,grade_level,academic_year_id',
                'teachingAssignment.classGroup.academicYear:id,name',
                'teachingAssignment.teacher:id,name,username,email,phone',
                'teachingAssignment.semester:id,name',
                'creator:id,name',
            ])
            ->withCount(['sections', 'materials', 'assignments', 'quizzes']);

        // Filter: Status (published/draft)
        if ($status = $request->string('status')->trim()->value()) {
            if (in_array($status, ['published', 'draft'], true)) {
                $query->where('status', $status);
            }
        }

        // Filter: Teacher (Nama Guru)
        if ($teacherId = $request->integer('teacher_id')) {
            $query->whereHas('teachingAssignment', fn ($q) => $q->where('teacher_id', $teacherId));
        }

        // Filter: Subject (Mata Pelajaran)
        if ($subjectId = $request->integer('subject_id')) {
            $query->whereHas('teachingAssignment', fn ($q) => $q->where('subject_id', $subjectId));
        }

        // Filter: Academic Year (Tahun Ajaran)
        if ($academicYearId = $request->integer('academic_year_id')) {
            $query->whereHas('teachingAssignment.classGroup', fn ($cg) => $cg->where('academic_year_id', $academicYearId));
        }

        // Filter: Class Group
        if ($classGroupId = $request->integer('class_group_id')) {
            $query->whereHas('teachingAssignment', fn ($q) => $q->where('class_group_id', $classGroupId));
        }

        // Filter: Periode Tanggal (from_date - to_date)
        if ($fromDate = $request->string('from_date')->trim()->value()) {
            $query->whereDate('created_at', '>=', $fromDate);
        }
        if ($toDate = $request->string('to_date')->trim()->value()) {
            $query->whereDate('created_at', '<=', $toDate);
        }

        // Filter: Search Keyword
        if ($search = $request->string('search')->trim()->value()) {
            $query->where(function ($q) use ($search) {
                $q->where('title', 'like', "%{$search}%")
                    ->orWhere('code', 'like', "%{$search}%")
                    ->orWhereHas('teachingAssignment.subject', fn ($sub) => $sub->where('name', 'like', "%{$search}%")->orWhere('code', 'like', "%{$search}%"))
                    ->orWhereHas('teachingAssignment.teacher', fn ($tch) => $tch->where('name', 'like', "%{$search}%")->orWhere('username', 'like', "%{$search}%"))
                    ->orWhereHas('teachingAssignment.classGroup', fn ($cg) => $cg->where('name', 'like', "%{$search}%"));
            });
        }

        $classrooms = $query->latest()->get();

        // High level overview metrics for the school
        $allSchoolClassrooms = Classroom::where('school_id', $schoolId);
        $classroomIds = (clone $allSchoolClassrooms)->pluck('id');

        $totalClassrooms = $classroomIds->count();
        $publishedCount = (clone $allSchoolClassrooms)->where('status', 'published')->count();
        $draftCount = (clone $allSchoolClassrooms)->where('status', 'draft')->count();

        $totalSections = CourseSection::whereIn('classroom_id', $classroomIds)->count();
        $totalMaterials = LearningMaterial::whereHas('section', fn ($q) => $q->whereIn('classroom_id', $classroomIds))->count();
        $totalAssignments = Assignment::whereIn('classroom_id', $classroomIds)->count();
        $totalQuizzes = Quiz::whereIn('classroom_id', $classroomIds)->count();

        $allAssignedTeacherIds = TeachingAssignment::whereHas('classGroup', fn ($q) => $q->where('school_id', $schoolId))
            ->distinct()
            ->pluck('teacher_id');

        $activeTeacherIds = TeachingAssignment::whereIn('id', (clone $allSchoolClassrooms)->pluck('teaching_assignment_id'))
            ->distinct()
            ->pluck('teacher_id');

        return response()->json([
            'data' => [
                'summary' => [
                    'total_classrooms' => $totalClassrooms,
                    'published_classrooms' => $publishedCount,
                    'draft_classrooms' => $draftCount,
                    'total_sections' => $totalSections,
                    'total_materials' => $totalMaterials,
                    'total_assignments' => $totalAssignments,
                    'total_quizzes' => $totalQuizzes,
                    'assigned_teachers_count' => $allAssignedTeacherIds->count(),
                    'active_teachers_count' => $activeTeacherIds->count(),
                ],
                'filter_options' => [
                    'academic_years' => AcademicYear::where('school_id', $schoolId)->orderByDesc('starts_on')->get(['id', 'name', 'is_active']),
                    'subjects' => Subject::where('school_id', $schoolId)->orderBy('name')->get(['id', 'code', 'name']),
                    'teachers' => User::where('school_id', $schoolId)->where('role', 'teacher')->orderBy('name')->get(['id', 'name']),
                ],
                'classrooms' => $classrooms,
            ],
        ]);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $schoolId = (int) $request->user()->school_id;

        $classroom = Classroom::query()
            ->where('school_id', $schoolId)
            ->with([
                'teachingAssignment.subject:id,code,name,category',
                'teachingAssignment.classGroup:id,name,grade_level,capacity',
                'teachingAssignment.classGroup.enrollments.student:id,name,username,email,phone',
                'teachingAssignment.teacher:id,name,username,email,phone',
                'teachingAssignment.semester:id,name',
                'creator:id,name,email',
                'sections.materials',
                'assignments' => fn ($q) => $q->withCount('submissions')->orderByDesc('due_at'),
                'quizzes' => fn ($q) => $q->withCount('attempts')->orderByDesc('created_at'),
            ])
            ->withCount(['sections', 'materials', 'assignments', 'quizzes'])
            ->findOrFail($id);

        return response()->json([
            'data' => $classroom,
        ]);
    }
}
