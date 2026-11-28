<?php

namespace App\Http\Controllers\Api\V1\Admin\Academic;

use App\Http\Controllers\Controller;
use App\Models\{StudentProfile, TeacherProfile, User};
use App\Services\AppleEduNotificationService;
use Illuminate\Http\{JsonResponse, Request};
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class PeopleController extends Controller
{
    public function students(Request $r): JsonResponse
    {
        $q = User::with('studentProfile')->where('school_id', $r->user()->school_id)->where('role', 'student');
        if ($s = $r->string('search')->trim()->value()) {
            $q->where(fn ($x) => $x->whereLike('name', "%$s%")->orWhereLike('username', "%$s%")->orWhereLike('email', "%$s%"));
        }
        return response()->json(['data' => $q->orderBy('name')->limit(200)->get()]);
    }

    public function teachers(Request $r): JsonResponse
    {
        $q = User::with('teacherProfile')->where('school_id', $r->user()->school_id)->where('role', 'teacher');
        if ($s = $r->string('search')->trim()->value()) {
            $q->where(fn ($x) => $x->whereLike('name', "%$s%")->orWhereLike('username', "%$s%")->orWhereLike('email', "%$s%"));
        }
        return response()->json(['data' => $q->orderBy('name')->limit(200)->get()]);
    }

    private function validateAvatarSize(?string $avatarUrl): ?string
    {
        if (! empty($avatarUrl) && str_starts_with($avatarUrl, 'data:image/')) {
            $commaPos = strpos($avatarUrl, ',');
            if ($commaPos !== false) {
                $base64 = substr($avatarUrl, $commaPos + 1);
                $decoded = base64_decode($base64, true);
                if ($decoded && strlen($decoded) > 204800) {
                    return 'Ukuran foto maksimal 200 KB.';
                }
            }
        }
        return null;
    }

    public function storeStudent(Request $r, AppleEduNotificationService $notifications): JsonResponse
    {
        $d = $r->validate([
            'name' => 'required|string|max:150',
            'username' => ['required', 'string', 'max:80', Rule::unique('users', 'username')],
            'email' => ['required', 'email', Rule::unique('users', 'email')],
            'password' => 'required|string|min:10',
            'nis' => ['required', 'string', 'max:50', Rule::unique('student_profiles', 'nis')],
            'nisn' => 'nullable|string|max:50',
            'gender' => 'nullable|in:L,P',
            'phone' => 'nullable|string|max:30',
            'parent_name' => 'nullable|string|max:150',
            'parent_phone' => 'nullable|string|max:30',
            'avatar_url' => 'nullable|string',
        ]);

        if ($err = $this->validateAvatarSize($d['avatar_url'] ?? null)) {
            return response()->json(['message' => $err, 'errors' => ['avatar_url' => [$err]]], 422);
        }

        $u = DB::transaction(function () use ($r, $d, $notifications) {
            app(\App\Services\TenantQuotaService::class)->assertCanAddStudent((int) $r->user()->school_id);
            $u = User::create([
                'school_id' => $r->user()->school_id,
                'name' => $d['name'],
                'username' => $d['username'],
                'email' => $d['email'],
                'password' => $d['password'],
                'role' => 'student',
                'status' => 'active',
                'subtitle' => 'Siswa',
                'avatar_url' => $d['avatar_url'] ?? null,
            ]);
            StudentProfile::create([
                'user_id' => $u->id,
                'nis' => $d['nis'],
                'nisn' => $d['nisn'] ?? null,
                'gender' => $d['gender'] ?? null,
                'phone' => $d['phone'] ?? null,
                'parent_name' => $d['parent_name'] ?? null,
                'parent_phone' => $d['parent_phone'] ?? null,
            ]);
            $notifications->notifySchoolAdmins((int) $u->school_id, 'Siswa baru: '.$u->name, 'Akun siswa baru telah ditambahkan ke sekolah.', '/admin/academic', ['user_id' => $u->id, 'role' => 'student']);
            return $u;
        });

        return response()->json(['data' => $u->load('studentProfile')], 201);
    }

    public function storeTeacher(Request $r, AppleEduNotificationService $notifications): JsonResponse
    {
        $d = $r->validate([
            'name' => 'required|string|max:150',
            'username' => ['required', 'string', 'max:80', Rule::unique('users', 'username')],
            'email' => ['required', 'email', Rule::unique('users', 'email')],
            'password' => 'required|string|min:10',
            'employee_no' => 'nullable|string|max:80',
            'phone' => 'nullable|string|max:30',
            'expertise' => 'nullable|string|max:150',
            'avatar_url' => 'nullable|string',
        ]);

        if ($err = $this->validateAvatarSize($d['avatar_url'] ?? null)) {
            return response()->json(['message' => $err, 'errors' => ['avatar_url' => [$err]]], 422);
        }

        $u = DB::transaction(function () use ($r, $d, $notifications) {
            $u = User::create([
                'school_id' => $r->user()->school_id,
                'name' => $d['name'],
                'username' => $d['username'],
                'email' => $d['email'],
                'password' => $d['password'],
                'role' => 'teacher',
                'status' => 'active',
                'subtitle' => 'Guru',
                'avatar_url' => $d['avatar_url'] ?? null,
            ]);
            TeacherProfile::create([
                'user_id' => $u->id,
                'employee_no' => $d['employee_no'] ?? null,
                'phone' => $d['phone'] ?? null,
                'expertise' => $d['expertise'] ?? null,
            ]);
            $notifications->notifySchoolAdmins((int) $u->school_id, 'Guru baru: '.$u->name, 'Akun guru baru telah ditambahkan ke sekolah.', '/admin/academic', ['user_id' => $u->id, 'role' => 'teacher']);
            return $u;
        });

        return response()->json(['data' => $u->load('teacherProfile')], 201);
    }

    public function updateStudent(Request $r, int $id): JsonResponse
    {
        $u = $this->person($r, $id, 'student');
        $d = $r->validate([
            'name' => 'required|string|max:150',
            'email' => ['required', 'email', Rule::unique('users', 'email')->ignore($u->id)],
            'nis' => 'required|string|max:50',
            'nisn' => 'nullable|string|max:50',
            'gender' => 'nullable|in:L,P',
            'phone' => 'nullable|string|max:30',
            'parent_name' => 'nullable|string|max:150',
            'parent_phone' => 'nullable|string|max:30',
            'status' => 'sometimes|in:active,inactive',
            'avatar_url' => 'nullable|string',
        ]);

        if ($err = $this->validateAvatarSize($d['avatar_url'] ?? null)) {
            return response()->json(['message' => $err, 'errors' => ['avatar_url' => [$err]]], 422);
        }

        $userData = [
            'name' => $d['name'],
            'email' => $d['email'],
            'status' => $d['status'] ?? $u->status,
        ];
        if (array_key_exists('avatar_url', $d)) {
            $userData['avatar_url'] = $d['avatar_url'];
        }
        $u->update($userData);

        $u->studentProfile()->updateOrCreate(
            ['user_id' => $u->id],
            collect($d)->only(['nis', 'nisn', 'gender', 'phone', 'parent_name', 'parent_phone'])->all()
        );

        return response()->json(['data' => $u->fresh()->load('studentProfile')]);
    }

    public function updateTeacher(Request $r, int $id): JsonResponse
    {
        $u = $this->person($r, $id, 'teacher');
        $d = $r->validate([
            'name' => 'required|string|max:150',
            'email' => ['required', 'email', Rule::unique('users', 'email')->ignore($u->id)],
            'employee_no' => 'nullable|string|max:80',
            'phone' => 'nullable|string|max:30',
            'expertise' => 'nullable|string|max:150',
            'status' => 'sometimes|in:active,inactive',
            'avatar_url' => 'nullable|string',
        ]);

        if ($err = $this->validateAvatarSize($d['avatar_url'] ?? null)) {
            return response()->json(['message' => $err, 'errors' => ['avatar_url' => [$err]]], 422);
        }

        $userData = [
            'name' => $d['name'],
            'email' => $d['email'],
            'status' => $d['status'] ?? $u->status,
        ];
        if (array_key_exists('avatar_url', $d)) {
            $userData['avatar_url'] = $d['avatar_url'];
        }
        $u->update($userData);

        $u->teacherProfile()->updateOrCreate(
            ['user_id' => $u->id],
            collect($d)->only(['employee_no', 'phone', 'expertise'])->all()
        );

        return response()->json(['data' => $u->fresh()->load('teacherProfile')]);
    }

    public function destroyStudent(Request $r, int $id): JsonResponse
    {
        $this->person($r, $id, 'student')->delete();
        return response()->json(null, 204);
    }

    public function destroyTeacher(Request $r, int $id): JsonResponse
    {
        $this->person($r, $id, 'teacher')->delete();
        return response()->json(null, 204);
    }

    private function person(Request $r, int $id, string $role): User
    {
        return User::where('school_id', $r->user()->school_id)->where('role', $role)->findOrFail($id);
    }
}
