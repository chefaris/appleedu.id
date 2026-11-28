<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Assignment;
use App\Models\AssignmentSubmission;
use App\Models\AttendanceRecord;
use App\Models\ClassEnrollment;
use App\Models\ClassSchedule;
use App\Models\Classroom;
use App\Models\FinalGradeRecord;
use App\Models\QuizAttempt;
use App\Models\School;
use App\Models\StudentProfile;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ParentPortalController extends Controller
{
    /**
     * Verifikasi akses wali murid menggunakan NISN/NIS dan Tanggal Lahir Siswa.
     */
    public function verify(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'identifier' => 'required|string',
            'birth_date' => 'required|string',
        ]);

        $identifier = trim($validated['identifier']);
        $rawBirthDate = trim($validated['birth_date']);

        // Normalisasi format tanggal lahir
        try {
            $parsedDate = Carbon::parse($rawBirthDate)->format('Y-m-d');
        } catch (\Throwable $e) {
            $parsedDate = $rawBirthDate;
        }

        // Cari profil siswa berdasarkan NISN atau NIS atau username siswa
        $profile = StudentProfile::with('user')
            ->where(function ($q) use ($identifier) {
                $q->where('nisn', $identifier)
                    ->orWhere('nis', $identifier)
                    ->orWhereHas('user', fn($u) => $u->where('username', $identifier));
            })
            ->first();

        if (!$profile || !$profile->user) {
            return response()->json([
                'message' => 'Data siswa tidak ditemukan. Pastikan NISN atau NIS yang dimasukkan sudah benar.',
            ], 404);
        }

        // Cocokkan tanggal lahir jika data birth_date ada di sistem
        if ($profile->birth_date) {
            $studentBirthDate = $profile->birth_date instanceof Carbon
                ? $profile->birth_date->format('Y-m-d')
                : Carbon::parse($profile->birth_date)->format('Y-m-d');

            if ($studentBirthDate !== $parsedDate) {
                return response()->json([
                    'message' => 'Tanggal lahir tidak sesuai dengan data terdaftar sekolah.',
                ], 422);
            }
        }

        $student = $profile->user;
        $token = base64_encode(hash_hmac('sha256', "parent:{$student->id}:{$student->username}", config('app.key')) . ":{$student->id}");

        return response()->json([
            'message' => 'Verifikasi berhasil. Selamat datang di Portal Pantauan Orang Tua.',
            'token' => $token,
            'student' => [
                'id' => $student->id,
                'name' => $student->name,
                'username' => $student->username,
                'nis' => $profile->nis,
                'nisn' => $profile->nisn,
                'parent_name' => $profile->parent_name,
            ],
        ]);
    }

    /**
     * Dashboard ringkasan akademik siswa untuk wali murid.
     */
    public function overview(Request $request): JsonResponse
    {
        $user = null;

        // Dukungan bearer token tertanda (stateless / API khusus wali murid)
        if ($request->bearerToken()) {
            $raw = base64_decode((string) $request->bearerToken());
            $parts = explode(':', $raw);
            if (count($parts) === 2) {
                [$hash, $studentId] = $parts;
                $candidate = User::find($studentId);
                if ($candidate && hash_equals(hash_hmac('sha256', "parent:{$candidate->id}:{$candidate->username}", config('app.key')), $hash)) {
                    $user = $candidate;
                }
            }
        }

        if (!$user) {
            $user = $request->user();
        }

        if (!$user || $user->role !== 'student') {
            return response()->json(['message' => 'Akses ditolak.'], 403);
        }

        $profile = StudentProfile::where('user_id', $user->id)->first();
        $enrollment = ClassEnrollment::where('student_id', $user->id)
            ->where('status', 'active')
            ->with(['classGroup.homeroomTeacher:id,name,email,phone', 'classGroup.academicYear:id,name'])
            ->first() ?: ClassEnrollment::where('student_id', $user->id)
                ->with(['classGroup.homeroomTeacher:id,name,email,phone', 'classGroup.academicYear:id,name'])
                ->first();

        $classGroup = $enrollment?->classGroup;

        // 1. Ringkasan Presensi
        $attendanceRecords = AttendanceRecord::where('student_id', $user->id)
            ->with(['session.classroom.teachingAssignment.subject:id,name', 'session.classroom.teachingAssignment.classGroup:id,name'])
            ->latest('created_at')
            ->get();

        $presentCount = $attendanceRecords->where('status', 'present')->count();
        $lateCount = $attendanceRecords->where('status', 'late')->count();
        $sickCount = $attendanceRecords->where('status', 'sick')->count();
        $excusedCount = $attendanceRecords->where('status', 'excused')->count();
        $unexcusedCount = $attendanceRecords->where('status', 'unexcused')->count();
        $totalSessions = $attendanceRecords->count();

        $attendanceRate = $totalSessions > 0
            ? round((($presentCount + $lateCount) / $totalSessions) * 100, 1)
            : 100;

        $recentAttendance = $attendanceRecords->take(8)->map(fn($r) => [
            'id' => $r->id,
            'status' => $r->status,
            'status_label' => match ($r->status) {
                'present' => 'Hadir',
                'late' => 'Terlambat',
                'sick' => 'Sakit',
                'excused' => 'Izin',
                'unexcused' => 'Alpa / Tanpa Keterangan',
                default => 'Hadir',
            },
            'recorded_at' => $r->checked_in_at ? $r->checked_in_at->format('Y-m-d H:i') : ($r->created_at ? $r->created_at->format('Y-m-d H:i') : null),
            'subject' => $r->session?->classroom?->teachingAssignment?->subject?->name ?? 'Pertemuan Kelas',
            'session_title' => $r->session?->title ?? 'Sesi Presensi',
            'notes' => $r->note,
        ]);

        // 2. Ringkasan Tugas & Penilaian
        $submissions = AssignmentSubmission::where('student_id', $user->id)
            ->with(['assignment.classroom.teachingAssignment.subject:id,name'])
            ->latest()
            ->take(8)
            ->get()
            ->map(fn($s) => [
                'id' => $s->id,
                'assignment_title' => $s->assignment?->title ?? 'Tugas',
                'subject' => $s->assignment?->classroom?->teachingAssignment?->subject?->name ?? 'Mata Pelajaran',
                'status' => $s->status,
                'score' => $s->score,
                'submitted_at' => $s->submitted_at ? $s->submitted_at->format('Y-m-d H:i') : null,
                'graded_at' => $s->graded_at ? $s->graded_at->format('Y-m-d H:i') : null,
                'teacher_feedback' => $s->feedback,
            ]);

        // 3. Ringkasan Kuis CBT
        $quizAttempts = QuizAttempt::where('student_id', $user->id)
            ->whereNotNull('submitted_at')
            ->with(['quiz.classroom.teachingAssignment.subject:id,name'])
            ->latest('submitted_at')
            ->take(8)
            ->get()
            ->map(fn($qa) => [
                'id' => $qa->id,
                'quiz_title' => $qa->quiz?->title ?? 'Kuis / Ujian CBT',
                'subject' => $qa->quiz?->classroom?->teachingAssignment?->subject?->name ?? 'Ujian CBT',
                'score' => $qa->total_score ?? $qa->objective_score,
                'completed_at' => $qa->submitted_at ? $qa->submitted_at->format('Y-m-d H:i') : null,
                'violations_count' => $qa->violations_count ?? 0,
            ]);

        // 4. Jadwal Pelajaran Mingguan Rombel Siswa
        $schedules = [];
        if ($classGroup) {
            $schedules = ClassSchedule::where('class_group_id', $classGroup->id)
                ->with(['subject:id,name,code', 'teacher:id,name'])
                ->orderBy('day_of_week')
                ->orderBy('start_time')
                ->get()
                ->map(fn($sc) => [
                    'id' => $sc->id,
                    'day_of_week' => $sc->day_of_week,
                    'start_time' => $sc->start_time,
                    'end_time' => $sc->end_time,
                    'subject' => $sc->subject?->name ?? 'Mapel',
                    'teacher' => $sc->teacher?->name ?? 'Guru',
                    'room' => $sc->room,
                ]);
        }

        // 5. Rapor Akademik Resmi (Hanya yang disetujui / dipublikasikan oleh sekolah)
        $classroomsForStudent = Classroom::query()
            ->where('school_id', $user->school_id)
            ->whereHas('teachingAssignment.classGroup.enrollments', fn($q) =>
                $q->where('student_id', $user->id)->where('status', 'active')
            )
            ->with([
                'teachingAssignment.subject:id,code,name',
                'teachingAssignment.teacher:id,name',
                'gradebookSetting',
            ])
            ->get();

        $reportCardItems = [];
        $totalClassrooms = $classroomsForStudent->count();
        $publishedClassrooms = 0;

        foreach ($classroomsForStudent as $classroom) {
            $isPublished = $classroom->gradebookSetting?->status === 'published';
            if ($isPublished) {
                $publishedClassrooms++;
                $record = FinalGradeRecord::where('classroom_id', $classroom->id)
                    ->where('student_id', $user->id)
                    ->first();

                $reportCardItems[] = [
                    'classroom_id' => $classroom->id,
                    'subject_name' => $classroom->teachingAssignment?->subject?->name ?? $classroom->title,
                    'subject_code' => $classroom->teachingAssignment?->subject?->code ?? '-',
                    'teacher_name' => $classroom->teachingAssignment?->teacher?->name ?? '-',
                    'passing_grade' => (float) ($classroom->gradebookSetting?->passing_grade ?? 75),
                    'final_score' => $record ? (float) $record->final_score : null,
                    'letter_grade' => $record?->letter_grade ?? '-',
                    'result_status' => $record?->result_status ?? 'passed',
                    'published_at' => $classroom->gradebookSetting?->published_at ? $classroom->gradebookSetting->published_at->format('d F Y') : null,
                ];
            }
        }

        $isReportCardPublished = $publishedClassrooms > 0;

        // 6. Informasi Sekolah
        $school = School::first();

        return response()->json([
            'student' => [
                'id' => $user->id,
                'name' => $user->name,
                'nis' => $profile?->nis,
                'nisn' => $profile?->nisn,
                'gender' => $profile?->gender === 'L' ? 'Laki-laki' : ($profile?->gender === 'P' ? 'Perempuan' : '-'),
                'birth_date' => $profile?->birth_date ? $profile->birth_date->format('d F Y') : null,
                'parent_name' => $profile?->parent_name,
                'parent_phone' => $profile?->parent_phone,
                'class_group' => $classGroup ? [
                    'id' => $classGroup->id,
                    'name' => $classGroup->name,
                    'grade_level' => $classGroup->grade_level,
                    'academic_year' => $classGroup->academicYear?->name,
                    'homeroom_teacher' => $classGroup->homeroomTeacher ? [
                        'name' => $classGroup->homeroomTeacher->name,
                        'phone' => $classGroup->homeroomTeacher->phone,
                        'email' => $classGroup->homeroomTeacher->email,
                    ] : null,
                ] : null,
            ],
            'attendance' => [
                'rate_percent' => $attendanceRate,
                'total_sessions' => $totalSessions,
                'present' => $presentCount,
                'late' => $lateCount,
                'sick' => $sickCount,
                'excused' => $excusedCount,
                'unexcused' => $unexcusedCount,
                'recent' => $recentAttendance,
            ],
            'assignments' => [
                'total_submitted' => $submissions->count(),
                'recent' => $submissions,
            ],
            'quizzes' => [
                'total_completed' => $quizAttempts->count(),
                'average_score' => $quizAttempts->count() > 0 ? round($quizAttempts->avg('score'), 1) : 0,
                'recent' => $quizAttempts,
            ],
            'schedules' => $schedules,
            'report_card' => [
                'is_published' => $isReportCardPublished,
                'total_subjects' => $totalClassrooms,
                'published_subjects' => $publishedClassrooms,
                'items' => $reportCardItems,
                'average_score' => count($reportCardItems) > 0 ? round(collect($reportCardItems)->avg('final_score'), 1) : null,
            ],
            'school' => [
                'name' => $school?->name ?? 'appleEdu School',
                'subdomain' => $school?->subdomain,
            ],
        ]);
    }
}
