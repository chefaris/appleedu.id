<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Models\PasswordResetRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class PasswordResetRequestController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $requests = PasswordResetRequest::query()
            ->with('user:id,name,email,username,school_id')
            ->where('status', 'pending')
            ->whereHas('user', fn ($query) => $query->where('school_id', $request->user()->school_id))
            ->latest()
            ->get()
            ->map(fn (PasswordResetRequest $resetRequest) => [
                'id' => $resetRequest->id,
                'identifier' => $resetRequest->requested_identifier,
                'requested_at' => $resetRequest->created_at,
                'user' => [
                    'id' => $resetRequest->user->id,
                    'name' => $resetRequest->user->name,
                    'username' => $resetRequest->user->username,
                    'email' => $resetRequest->user->email,
                ],
            ]);

        return response()->json(['data' => $requests]);
    }

    public function reset(Request $request, int $id): JsonResponse
    {
        $validated = $request->validate([
            'password' => ['required', 'string', 'min:10', 'confirmed'],
        ]);

        DB::transaction(function () use ($request, $id, $validated) {
            $resetRequest = PasswordResetRequest::query()
                ->where('status', 'pending')
                ->whereHas('user', fn ($query) => $query->where('school_id', $request->user()->school_id))
                ->with('user')
                ->lockForUpdate()
                ->findOrFail($id);

            $resetRequest->user->password = $validated['password'];
            $resetRequest->user->save();
            $resetRequest->update([
                'status' => 'completed',
                'handled_by' => $request->user()->id,
                'handled_at' => now(),
            ]);
        });

        return response()->json(['message' => 'Password akun berhasil diatur ulang.']);
    }
}
