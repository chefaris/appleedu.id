<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\Assignment;
use App\Models\Classroom;
use App\Models\FinalGradeRecord;
use App\Models\GradeAdjustment;
use App\Models\GradebookSetting;
use App\Models\LearningMaterial;
use App\Models\Quiz;
use App\Models\User;
use App\Services\GradebookService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class LearningAnalyticsController extends Controller
{
    public function __construct(private GradebookService $gradebook) {}

    public function __invoke(Request $request): JsonResponse
    {
        $classrooms = Classroom::query()
            ->where('school_id',$request->user()->school_id)
            ->with(['teachingAssignment.subject:id,code,name','teachingAssignment.classGroup:id,name','teachingAssignment.teacher:id,name','gradebookSetting'])
            ->orderBy('title')
            ->get();

        $publishedIds = GradebookSetting::whereIn('classroom_id',$classrooms->pluck('id'))
            ->where('status','published')->pluck('classroom_id');

        $records = FinalGradeRecord::whereIn('classroom_id',$publishedIds)->get();
        $avg = $records->count() ? round((float)$records->avg('final_score'),2) : null;
        $passRate = $records->count() ? round(($records->where('result_status','passed')->count()/$records->count())*100,2) : null;

        $classes = $classrooms->map(function (Classroom $classroom) {
            $payload = $this->gradebook->classroomPayload($classroom);
            return [
                'id'=>$classroom->id,
                'title'=>$classroom->title,
                'subject'=>$classroom->teachingAssignment?->subject,
                'class_group'=>$classroom->teachingAssignment?->classGroup,
                'teacher'=>$classroom->teachingAssignment?->teacher,
                'grade_status'=>$payload['settings']['status'],
                'summary'=>$payload['summary'],
            ];
        })->values();

        return response()->json(['data'=>[
            'summary'=>[
                'classrooms'=>$classrooms->count(),
                'published_gradebooks'=>$publishedIds->count(),
                'published_students'=>$records->count(),
                'school_average'=>$avg,
                'pass_rate'=>$passRate,
                'at_risk'=>$classes->sum(fn($c)=>(int)$c['summary']['at_risk']),
            ],
            'classes'=>$classes,
        ]]);
    }

    public function show(Request $request, int $classroomId): JsonResponse
    {
        $classroom = Classroom::query()
            ->where('school_id', $request->user()->school_id)
            ->findOrFail($classroomId);

        return response()->json(['data' => $this->gradebook->classroomPayload($classroom)]);
    }

    public function publish(Request $request, int $classroomId): JsonResponse
    {
        $classroom = Classroom::where('school_id', $request->user()->school_id)->findOrFail($classroomId);

        return DB::transaction(function () use ($request, $classroom) {
            $payload = $this->gradebook->classroomPayload($classroom);
            $now = now();

            FinalGradeRecord::where('classroom_id', $classroom->id)->delete();

            foreach ($payload['students'] as $row) {
                if ($row['final_score'] === null) continue;
                FinalGradeRecord::updateOrCreate(
                    ['classroom_id'=>$classroom->id,'student_id'=>$row['student']['id']],
                    [
                        'school_id'=>$classroom->school_id,
                        'assignment_average'=>$row['assignment_average'],
                        'quiz_average'=>$row['quiz_average'],
                        'adjustment'=>$row['adjustment'],
                        'final_score'=>$row['final_score'],
                        'letter_grade'=>$row['letter_grade'],
                        'result_status'=>$row['passed'] ? 'passed' : 'failed',
                        'created_at'=>$now,
                        'updated_at'=>$now,
                    ]
                );
            }

            GradebookSetting::where('classroom_id', $classroom->id)->update([
                'status' => 'published',
                'published_by' => $request->user()->id,
                'published_at' => $now,
            ]);

            return response()->json(['data' => $this->gradebook->classroomPayload($classroom)]);
        });
    }

    public function unpublish(Request $request, int $classroomId): JsonResponse
    {
        $classroom = Classroom::where('school_id', $request->user()->school_id)->findOrFail($classroomId);

        return DB::transaction(function () use ($classroom) {
            FinalGradeRecord::where('classroom_id', $classroom->id)->delete();

            GradebookSetting::where('classroom_id', $classroom->id)->update([
                'status' => 'draft',
                'published_by' => null,
                'published_at' => null,
            ]);

            return response()->json(['data' => $this->gradebook->classroomPayload($classroom)]);
        });
    }

    public function publishAll(Request $request): JsonResponse
    {
        $classrooms = Classroom::where('school_id', $request->user()->school_id)->get();
        $now = now();

        DB::transaction(function () use ($request, $classrooms, $now) {
            foreach ($classrooms as $classroom) {
                $payload = $this->gradebook->classroomPayload($classroom);
                FinalGradeRecord::where('classroom_id', $classroom->id)->delete();

                foreach ($payload['students'] as $row) {
                    if ($row['final_score'] === null) continue;
                    FinalGradeRecord::updateOrCreate(
                        ['classroom_id'=>$classroom->id,'student_id'=>$row['student']['id']],
                        [
                            'school_id'=>$classroom->school_id,
                            'assignment_average'=>$row['assignment_average'],
                            'quiz_average'=>$row['quiz_average'],
                            'adjustment'=>$row['adjustment'],
                            'final_score'=>$row['final_score'],
                            'letter_grade'=>$row['letter_grade'],
                            'result_status'=>$row['passed'] ? 'passed' : 'failed',
                            'created_at'=>$now,
                            'updated_at'=>$now,
                        ]
                    );
                }

                GradebookSetting::where('classroom_id', $classroom->id)->update([
                    'status' => 'published',
                    'published_by' => $request->user()->id,
                    'published_at' => $now,
                ]);
            }
        });

        return response()->json(['message' => 'Seluruh buku nilai dan rapor sekolah berhasil dipublikasikan ke siswa dan wali murid.']);
    }

    public function studentReportCard(Request $request, int $studentId): JsonResponse
    {
        $student = User::where('school_id', $request->user()->school_id)
            ->where('role', 'student')
            ->with('studentProfile')
            ->findOrFail($studentId);

        $classrooms = Classroom::query()
            ->where('school_id', $request->user()->school_id)
            ->whereHas('teachingAssignment.classGroup.enrollments', fn ($q) =>
                $q->where('student_id', $student->id)->where('status','active')
            )
            ->with([
                'teachingAssignment.subject:id,code,name',
                'teachingAssignment.classGroup:id,name,grade_level',
                'teachingAssignment.classGroup.homeroomTeacher:id,name',
                'teachingAssignment.semester:id,name',
                'teachingAssignment.teacher:id,name',
                'gradebookSetting'
            ])
            ->get();

        $items = [];
        foreach ($classrooms as $classroom) {
            $setting = $classroom->gradebookSetting;
            $record = FinalGradeRecord::where('classroom_id', $classroom->id)
                ->where('student_id', $student->id)
                ->first();

            $liveRow = $this->gradebook->studentRow(
                $student,
                $classroom,
                $this->gradebook->setting($classroom),
                Assignment::where('classroom_id', $classroom->id)->where('status', 'published')->get(['id','title','max_score','due_at']),
                Quiz::where('classroom_id', $classroom->id)->where('status', 'published')->withSum('questions as max_score', 'points')->get(),
                LearningMaterial::whereHas('section', fn($q)=>$q->where('classroom_id', $classroom->id))->where('is_published', true)->pluck('id'),
                GradeAdjustment::where('classroom_id', $classroom->id)->where('student_id', $student->id)->first()
            );

            $items[] = [
                'id' => $classroom->id,
                'title' => $classroom->title,
                'subject' => $classroom->teachingAssignment?->subject,
                'class_group' => $classroom->teachingAssignment?->classGroup,
                'semester' => $classroom->teachingAssignment?->semester,
                'teacher' => $classroom->teachingAssignment?->teacher,
                'passing_grade' => (float) ($setting?->passing_grade ?? 75),
                'published' => $setting?->status === 'published',
                'published_at' => $setting?->published_at,
                'final_grade' => [
                    'final_score' => $record ? (float)$record->final_score : $liveRow['final_score'],
                    'letter_grade' => $record ? $record->letter_grade : $liveRow['letter_grade'],
                    'result_status' => $record ? $record->result_status : ($liveRow['passed'] ? 'passed' : 'failed'),
                    'assignment_average' => $record ? (float)$record->assignment_average : $liveRow['assignment_average'],
                    'quiz_average' => $record ? (float)$record->quiz_average : $liveRow['quiz_average'],
                ]
            ];
        }

        $firstCg = $classrooms->first()?->teachingAssignment?->classGroup;

        return response()->json(['data' => [
            'student' => [
                'id' => $student->id,
                'name' => $student->name,
                'username' => $student->username,
                'nis' => $student->studentProfile?->nis,
                'nisn' => $student->studentProfile?->nisn,
                'class_group_name' => $firstCg?->name ?? 'X',
                'homeroom_teacher' => $firstCg?->homeroomTeacher?->name ?? 'Wali Kelas',
            ],
            'items' => $items,
        ]]);
    }
}

