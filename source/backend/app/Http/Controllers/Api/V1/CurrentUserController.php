<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Models\LandlordUser;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class CurrentUserController extends Controller
{
    public function __invoke(Request $request): JsonResponse
    {
        $user = $request->user();
        $isCentralDomain = in_array(
            strtolower($request->getHost()),
            config('tenancy.central_domains', []),
            true
        );

        if ($user instanceof LandlordUser) {
            abort_unless($isCentralDomain || app()->environment(['local', 'testing']), 403);

            return response()->json([
                'user' => [
                    'id' => (string) $user->id,
                    'name' => $user->name,
                    'username' => $user->email,
                    'email' => $user->email,
                    'role' => 'superadmin',
                    'initials' => $user->initials,
                    'school' => 'appleEdu SaaS',
                    'subtitle' => 'Superadmin SaaS',
                ],
            ]);
        }

        abort_if($isCentralDomain && ! app()->environment(['local', 'testing']), 403);
        abort_unless(tenancy()->initialized || app()->environment(['local', 'testing']), 404);
        $user->loadMissing('school');

        return response()->json([
            'user' => new UserResource($user),
        ]);
    }

    public function update(Request $request): JsonResponse
    {
        $user = $request->user();
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:150'],
            'email' => ['required', 'email', 'max:255', Rule::unique('users', 'email')->ignore($user->id)],
            'avatar_url' => ['nullable', 'string'],
            'current_password' => ['required_with:password', 'current_password'],
            'password' => ['nullable', 'string', 'min:10', 'confirmed'],
        ]);

        if (!empty($validated['avatar_url']) && str_starts_with($validated['avatar_url'], 'data:image/')) {
            $base64Data = substr($validated['avatar_url'], strpos($validated['avatar_url'], ',') + 1);
            $decoded = base64_decode($base64Data, true);
            if ($decoded && strlen($decoded) > 204800) {
                return response()->json([
                    'message' => 'Ukuran foto maksimal 200 KB.',
                    'errors' => ['avatar_url' => ['Ukuran foto maksimal 200 KB.']],
                ], 422);
            }
        }

        $user->name = $validated['name'];
        $user->email = $validated['email'];
        if (array_key_exists('avatar_url', $validated)) {
            $user->avatar_url = $validated['avatar_url'];
        }
        if (!empty($validated['password'])) {
            $user->password = $validated['password'];
        }
        $user->save();
        $user->loadMissing('school');

        return response()->json([
            'message' => 'Profil berhasil diperbarui.',
            'user' => new UserResource($user),
        ]);
    }
}
