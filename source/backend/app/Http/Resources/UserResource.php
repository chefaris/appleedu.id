<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class UserResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $role = strtolower(trim((string) ($this->role ?? '')));
        $normalizedRole = match ($role) {
            'super_admin', 'superadmin', 'super-admin', 'admin' => 'admin',
            'teacher', 'guru' => 'teacher',
            'student', 'siswa' => 'student',
            default => $role ?: null,
        };

        return [
            'id' => (string) $this->id,
            'name' => $this->name,
            'username' => $this->username,
            'email' => $this->email,
            'role' => $normalizedRole,
            'avatar_url' => $this->avatar_url,
            'initials' => $this->initials,
            'school' => $this->school?->name ?? 'Pratama Kreatif Mandiri',
            'subtitle' => $this->subtitle ?? match ($normalizedRole) {
                'student' => 'Siswa',
                'teacher' => 'Guru',
                'admin' => 'Administrator',
                default => 'Pengguna appleEdu',
            },
        ];
    }
}
