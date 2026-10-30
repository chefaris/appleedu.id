<?php

namespace App\Http\Controllers\Api\V1\Teacher;

use App\Http\Controllers\Controller;
use App\Models\Classroom;
use App\Models\TeachingAssignment;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class ClassroomController extends Controller
{
    private function owned(Request $request, bool $ignoreYear = false)
    {
        $query = Classroom::query()
            ->where('school_id', $request->user()->school_id)
            ->whereHas('teachingAssignment', fn ($q) => $q->where('teacher_id', $request->user()->id));

        if (! $ignoreYear) {
            if ($yearId = $request->query('academic_year_id')) {
                $query->whereHas('teachingAssignment.classGroup', fn ($q) => $q->where('academic_year_id', $yearId));
            } elseif (! $request->boolean('all_years')) {
                $query->whereHas('teachingAssignment.classGroup.academicYear', fn ($q) => $q->where('is_active', true));
            }
        }

        return $query;
    }

    public function index(Request $request): JsonResponse
    {
        $items = $this->owned($request)
            ->with([
                'teachingAssignment.subject:id,code,name',
                'teachingAssignment.classGroup:id,name,grade_level,academic_year_id',
                'teachingAssignment.semester:id,name',
            ])
            ->withCount(['sections', 'materials'])
            ->latest()
            ->get();

        $teacherYears = \App\Models\AcademicYear::where('school_id', $request->user()->school_id)
            ->whereHas('classes.teachingAssignments', fn ($q) => $q->where('teacher_id', $request->user()->id))
            ->orderByDesc('starts_on')
            ->get(['id', 'name', 'is_active']);

        $activeYear = \App\Models\AcademicYear::where('school_id', $request->user()->school_id)
            ->where('is_active', true)->first(['id', 'name']);

        return response()->json([
            'data' => $items,
            'meta' => [
                'academic_years' => $teacherYears,
                'active_academic_year' => $activeYear,
            ]
        ]);
    }

    public function meta(Request $request): JsonResponse
    {
        $assignmentsQuery = TeachingAssignment::query()
            ->where('teacher_id', $request->user()->id)
            ->whereHas('classGroup', fn ($q) => $q->where('school_id', $request->user()->school_id));

        if ($yearId = $request->query('academic_year_id')) {
            $assignmentsQuery->whereHas('classGroup', fn ($q) => $q->where('academic_year_id', $yearId));
        } elseif (! $request->boolean('all_years')) {
            $assignmentsQuery->whereHas('classGroup.academicYear', fn ($q) => $q->where('is_active', true));
        }

        $assignments = $assignmentsQuery
            ->with(['subject:id,code,name', 'classGroup:id,name,grade_level', 'semester:id,name'])
            ->with('classroom:id,teaching_assignment_id,title,status')
            ->get();

        return response()->json(['data' => $assignments]);
    }

    public function cloneContent(Request $request, int $id): JsonResponse
    {
        $targetClassroom = $this->owned($request, true)->findOrFail($id);

        $data = $request->validate([
            'source_classroom_id' => 'required|integer',
        ]);

        $sourceClassroom = Classroom::where('school_id', $request->user()->school_id)
            ->whereHas('teachingAssignment', fn ($q) => $q->where('teacher_id', $request->user()->id))
            ->with(['sections.materials'])
            ->findOrFail($data['source_classroom_id']);

        $clonedSectionsCount = 0;
        $clonedMaterialsCount = 0;

        \Illuminate\Support\Facades\DB::transaction(function () use ($sourceClassroom, $targetClassroom, &$clonedSectionsCount, &$clonedMaterialsCount) {
            $basePosition = (int) $targetClassroom->sections()->max('position');

            foreach ($sourceClassroom->sections as $section) {
                $basePosition++;
                $newSection = $targetClassroom->sections()->create([
                    'title' => $section->title,
                    'description' => $section->description,
                    'position' => $basePosition,
                    'is_published' => $section->is_published,
                ]);
                $clonedSectionsCount++;

                foreach ($section->materials as $mat) {
                    $newSection->materials()->create([
                        'title' => $mat->title,
                        'type' => $mat->type,
                        'summary' => $mat->summary,
                        'content' => $mat->content,
                        'external_url' => $mat->external_url,
                        'file_path' => $mat->file_path,
                        'original_name' => $mat->original_name,
                        'mime_type' => $mat->mime_type,
                        'file_size' => $mat->file_size,
                        'duration_minutes' => $mat->duration_minutes,
                        'position' => $mat->position,
                        'is_preview' => $mat->is_preview,
                        'is_published' => $mat->is_published,
                        'published_at' => $mat->published_at,
                    ]);
                    $clonedMaterialsCount++;
                }
            }
        });

        return response()->json([
            'message' => "Berhasil menyalin {$clonedSectionsCount} topik dan {$clonedMaterialsCount} materi pembelajaran.",
            'data' => [
                'cloned_sections_count' => $clonedSectionsCount,
                'cloned_materials_count' => $clonedMaterialsCount,
            ]
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'teaching_assignment_id' => ['required', 'integer'],
            'title' => ['required', 'string', 'max:180'],
            'description' => ['nullable', 'string', 'max:5000'],
        ]);

        $assignment = TeachingAssignment::query()
            ->where('teacher_id', $request->user()->id)
            ->whereHas('classGroup', fn ($q) => $q->where('school_id', $request->user()->school_id))
            ->findOrFail($data['teaching_assignment_id']);

        $existing = Classroom::where('teaching_assignment_id', $assignment->id)->first();
        if ($existing) {
            return response()->json(['message' => 'Penugasan ini sudah memiliki kelas digital.', 'data' => $existing], 422);
        }

        $classroom = Classroom::create([
            'school_id' => $request->user()->school_id,
            'teaching_assignment_id' => $assignment->id,
            'created_by' => $request->user()->id,
            'title' => $data['title'],
            'code' => $assignment->subject?->code,
            'description' => $data['description'] ?? null,
            'status' => 'draft',
        ]);

        return response()->json(['data' => $classroom->load([
            'teachingAssignment.subject:id,code,name',
            'teachingAssignment.classGroup:id,name,grade_level',
            'teachingAssignment.semester:id,name',
        ])], 201);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $classroom = $this->owned($request)
            ->with([
                'teachingAssignment.subject:id,code,name',
                'teachingAssignment.classGroup:id,name,grade_level',
                'teachingAssignment.semester:id,name',
                'sections.materials',
            ])
            ->withCount(['sections', 'materials'])
            ->findOrFail($id);

        return response()->json(['data' => $classroom]);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $classroom = $this->owned($request)->findOrFail($id);
        $data = $request->validate([
            'title' => ['sometimes', 'required', 'string', 'max:180'],
            'description' => ['nullable', 'string', 'max:5000'],
        ]);
        $classroom->update($data);
        return response()->json(['data' => $classroom]);
    }

    public function publish(Request $request, int $id): JsonResponse
    {
        $classroom = $this->owned($request)->with('sections.materials')->findOrFail($id);
        $data = $request->validate(['published' => ['required', 'boolean']]);

        if ($data['published']) {
            $publishedMaterials = $classroom->sections
                ->where('is_published', true)
                ->sum(fn ($section) => $section->materials->where('is_published', true)->count());
            if ($publishedMaterials < 1) {
                return response()->json(['message' => 'Publikasikan minimal satu materi sebelum kelas dibuka untuk siswa.'], 422);
            }
        }

        $classroom->update([
            'status' => $data['published'] ? 'published' : 'draft',
            'published_at' => $data['published'] ? now() : null,
        ]);

        return response()->json(['data' => $classroom->fresh()]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $classroom = $this->owned($request)->with('sections.materials')->findOrFail($id);
        foreach ($classroom->sections as $section) {
            foreach ($section->materials as $material) {
                if ($material->file_path) Storage::disk('public')->delete($material->file_path);
            }
        }
        $classroom->delete();
        return response()->json(null, 204);
    }
}
