<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\PasswordResetRequest;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PasswordResetRequestController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'identifier' => ['required', 'string', 'max:255'],
        ]);
        $identifier = trim($validated['identifier']);

        $user = User::query()
            ->where(fn ($query) => $query
                ->whereRaw('LOWER(email) = ?', [mb_strtolower($identifier)])
                ->orWhere('username', $identifier))
            ->first();

        if ($user) {
            PasswordResetRequest::query()->firstOrCreate(
                ['user_id' => $user->id, 'status' => 'pending'],
                ['requested_identifier' => $identifier],
            );
        }

        return response()->json([
            'message' => 'Jika akun ditemukan, permintaan reset password akan ditinjau oleh admin.',
        ], 202);
    }
}
