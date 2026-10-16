<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureUserHasRole
{
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $request->user();

        if (! $user) {
            abort(401, 'Unauthenticated.');
        }

        $currentRole = strtolower(trim((string) $user->role));
        $normalizedRoles = array_map(fn (string $role) => strtolower(trim($role)), $roles);

        $allowed = in_array($currentRole, $normalizedRoles, true)
            || in_array(match ($currentRole) {
                'super_admin', 'superadmin', 'super-admin' => 'admin',
                'guru' => 'teacher',
                'siswa' => 'student',
                default => $currentRole,
            }, $normalizedRoles, true);

        if (! $allowed) {
            abort(403, 'Anda tidak memiliki akses ke area ini.');
        }

        return $next($request);
    }
}
