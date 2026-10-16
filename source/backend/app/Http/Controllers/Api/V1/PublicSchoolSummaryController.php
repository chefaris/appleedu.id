<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Assignment;
use App\Models\AssignmentSubmission;
use App\Models\ClassEnrollment;
use App\Models\ClassGroup;
use App\Models\Classroom;
use App\Models\FinalGradeRecord;
use App\Models\GradebookSetting;
use App\Models\Quiz;
use App\Models\QuizAttempt;
use App\Models\School;
use App\Models\User;
use Illuminate\Http\JsonResponse;

class PublicSchoolSummaryController extends Controller
{
    public function __invoke(): JsonResponse
    {
        if (! tenancy()->initialized && ! app()->environment(['local', 'testing'])) {
            return response()->json(['message' => 'School statistics are only available on a tenant domain.'], 404);
        }

        $school = School::query()->where('is_active', true)->orderBy('id')->first();
        if (!$school) {
            return response()->json(['message' => 'Statistik sekolah belum tersedia.'], 503);
        }

        $activeStudents = User::query()
            ->where('school_id', $school->id)
            ->whereIn('role', ['student', 'siswa'])
            ->where('status', 'active')
            ->count();

        $activeClassGroups = ClassGroup::query()
            ->where('school_id', $school->id)
            ->where('is_active', true)
            ->get(['id']);

        $classrooms = Classroom::query()
            ->where('school_id', $school->id)
            ->whereHas('teachingAssignment.classGroup', fn ($query) => $query
                ->where('school_id', $school->id)
                ->where('is_active', true))
            ->with('teachingAssignment:id,class_group_id')
            ->get(['id', 'teaching_assignment_id']);

        $publishedGradebookIds = GradebookSetting::query()
            ->whereIn('classroom_id', $classrooms->pluck('id'))
            ->where('status', 'published')
            ->pluck('classroom_id');
        $averageGrade = $publishedGradebookIds->isEmpty()
            ? null
            : FinalGradeRecord::query()
                ->whereIn('classroom_id', $publishedGradebookIds)
                ->whereNotNull('published_at')
                ->avg('final_score');

        $activityOpportunities = 0;
        $completedActivities = 0;

        foreach ($classrooms as $classroom) {
            $classGroupId = $classroom->teachingAssignment?->class_group_id;
            if (!$classGroupId) {
                continue;
            }

            $enrolledStudentIds = ClassEnrollment::query()
                ->where('class_group_id', $classGroupId)
                ->where('status', 'active')
                ->whereHas('student', fn ($query) => $query
                    ->where('status', 'active')
                    ->whereIn('role', ['student', 'siswa']))
                ->pluck('student_id');

            $assignmentIds = Assignment::query()
                ->where('classroom_id', $classroom->id)
                ->where('status', 'published')
                ->pluck('id');
            $quizIds = Quiz::query()
                ->where('classroom_id', $classroom->id)
                ->where('status', 'published')
                ->pluck('id');

            $activityOpportunities += $enrolledStudentIds->count() * ($assignmentIds->count() + $quizIds->count());
            $completedActivities += AssignmentSubmission::query()
                ->whereIn('assignment_id', $assignmentIds)
                ->whereIn('student_id', $enrolledStudentIds)
                ->whereIn('status', ['submitted', 'graded'])
                ->count();
            foreach ($quizIds as $quizId) {
                $completedActivities += QuizAttempt::query()
                    ->where('quiz_id', $quizId)
                    ->whereIn('student_id', $enrolledStudentIds)
                    ->where('status', 'submitted')
                    ->distinct('student_id')
                    ->count('student_id');
            }
        }

        return response()->json([
            'data' => [
                'active_classes' => $activeClassGroups->count(),
                'average_grade' => $averageGrade === null ? null : round((float) $averageGrade, 1),
                'activity_completion' => $activityOpportunities === 0
                    ? null
                    : round(($completedActivities / $activityOpportunities) * 100),
                'active_students' => $activeStudents,
            ],
        ]);
    }
}
