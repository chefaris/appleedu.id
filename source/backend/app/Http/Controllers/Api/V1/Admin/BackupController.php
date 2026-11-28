<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\AcademicYear;
use App\Models\ClassEnrollment;
use App\Models\ClassGroup;
use App\Models\Classroom;
use App\Models\Major;
use App\Models\School;
use App\Models\Semester;
use App\Models\Subject;
use App\Models\TeachingAssignment;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\StreamedResponse;

class BackupController extends Controller
{
    public function export(Request $request)
    {
        $schoolId = $request->user()->school_id;
        $school = School::find($schoolId);

        $data = [
            'app' => 'appleEdu Academic Management System',
            'version' => '1.0',
            'backup_timestamp' => now()->toIso8601String(),
            'school' => $school ? [
                'id' => $school->id,
                'name' => $school->name,
                'npsn' => $school->npsn,
                'address' => $school->address,
                'email' => $school->email,
                'phone' => $school->phone,
            ] : null,
            'academic_years' => AcademicYear::where('school_id', $schoolId)->get(),
            'semesters' => Semester::where('school_id', $schoolId)->get(),
            'majors' => Major::where('school_id', $schoolId)->get(),
            'classes' => ClassGroup::where('school_id', $schoolId)->with(['major:id,name,code', 'homeroomTeacher:id,name'])->get(),
            'subjects' => Subject::where('school_id', $schoolId)->get(),
            'teachers' => User::where('school_id', $schoolId)
                ->where('role', 'teacher')
                ->with('teacherProfile')
                ->get()
                ->makeHidden(['password', 'remember_token']),
            'students' => User::where('school_id', $schoolId)
                ->where('role', 'student')
                ->with('studentProfile')
                ->get()
                ->makeHidden(['password', 'remember_token']),
            'enrollments' => ClassEnrollment::whereHas('classGroup', fn ($q) => $q->where('school_id', $schoolId))
                ->with(['student:id,name,username', 'classGroup:id,name'])
                ->get(),
            'teaching_assignments' => TeachingAssignment::whereHas('classGroup', fn ($q) => $q->where('school_id', $schoolId))
                ->with(['teacher:id,name', 'subject:id,name,code', 'classGroup:id,name', 'semester:id,name'])
                ->get(),
            'classrooms' => Classroom::where('school_id', $schoolId)->get(),
        ];

        $json = json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
        $filename = 'appleEdu-backup-' . preg_replace('/[^a-zA-Z0-9_\-]/', '_', strtolower($school?->name ?? 'school')) . '-' . now()->format('Y-m-d_His') . '.json';

        return response($json, 200, [
            'Content-Type' => 'application/json',
            'Content-Disposition' => "attachment; filename=\"{$filename}\"",
        ]);
    }
}
