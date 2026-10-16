<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Requests\Auth\LoginRequest;
use App\Http\Resources\UserResource;
use App\Models\LandlordUser;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function login(LoginRequest $request): JsonResponse
    {
        $data = $request->validated();
        $identifier = mb_strtolower(trim($data['identifier']));
        $isCentralDomain = in_array(
            strtolower($request->getHost()),
            config('tenancy.central_domains', []),
            true
        );

        if ($isCentralDomain) {
            $landlordUser = LandlordUser::query()
                ->whereRaw('LOWER(email) = ?', [$identifier])
                ->first();

            if ($landlordUser) {
                if (! Hash::check($data['password'], $landlordUser->password)
                    || ! in_array(strtolower($landlordUser->role), ['superadmin', 'super_admin', 'super-admin'], true)) {
                    throw ValidationException::withMessages([
                        'identifier' => ['Email/username atau password tidak sesuai.'],
                    ]);
                }

                Auth::guard('web')->logout();
                Auth::guard('landlord')->login($landlordUser);
                $request->session()->regenerate();

                return response()->json([
                    'message' => 'Login berhasil.',
                    'user' => [
                        'id' => (string) $landlordUser->id,
                        'name' => $landlordUser->name,
                        'username' => $landlordUser->email,
                        'email' => $landlordUser->email,
                        'role' => 'superadmin',
                        'initials' => $landlordUser->initials,
                        'school' => 'appleEdu SaaS',
                        'subtitle' => 'Superadmin SaaS',
                    ],
                ]);
            }

            if (! app()->environment(['local', 'testing'])) {
                throw ValidationException::withMessages([
                    'identifier' => ['Email/username atau password tidak sesuai.'],
                ]);
            }
        } elseif (! tenancy()->initialized) {
            abort(404, 'Tenant tidak terdaftar.');
        }

        if (tenancy()->initialized && in_array(tenant()->status, ['suspended', 'terminated', 'provisioning', 'failed'], true)) {
            throw ValidationException::withMessages([
                'identifier' => ['Layanan sekolah tidak tersedia. Hubungi superadmin appleEdu.'],
            ]);
        }

        $user = User::query()
            ->with('school')
            ->where(fn ($query) => $query
                ->whereRaw('LOWER(email) = ?', [$identifier])
                ->orWhereRaw('LOWER(username) = ?', [$identifier]))
            ->first();

        if (! $user || ! Hash::check($data['password'], $user->password)) {
            throw ValidationException::withMessages([
                'identifier' => ['Email/username atau password tidak sesuai.'],
            ]);
        }

        if ($user->status !== 'active') {
            throw ValidationException::withMessages([
                'identifier' => ['Akun ini sedang tidak aktif. Hubungi administrator sekolah.'],
            ]);
        }

        Auth::guard('landlord')->logout();
        Auth::guard('web')->login($user);
        $request->session()->regenerate();

        return response()->json([
            'message' => 'Login berhasil.',
            'user' => new UserResource($user),
        ]);
    }

    public function logout(Request $request): JsonResponse
    {
        Auth::guard('web')->logout();
        Auth::guard('landlord')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->json([
            'message' => 'Logout berhasil.',
        ]);
    }
}
