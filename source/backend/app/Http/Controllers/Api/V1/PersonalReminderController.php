<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\PersonalReminder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PersonalReminderController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $userId = $user->id;
        $userRole = $user->role;

        $query = PersonalReminder::with(['user:id,name,role'])
            ->where(function ($q) use ($userId, $userRole) {
                $q->where('user_id', $userId)
                  ->orWhere(function ($g) use ($userRole) {
                      $g->where('is_global', true)
                        ->where(function ($aud) use ($userRole) {
                            $aud->where('audience', 'all')
                                ->orWhere('audience', $userRole);
                        });
                  });
            });

        if ($request->filled('month')) {
            $query->where('reminder_date', 'like', $request->query('month').'%');
        } elseif ($request->filled('start_date') && $request->filled('end_date')) {
            $query->whereBetween('reminder_date', [$request->query('start_date'), $request->query('end_date')]);
        }

        $reminders = $query->orderBy('reminder_date')
            ->orderBy('reminder_time')
            ->orderBy('id')
            ->get();

        return response()->json([
            'data' => $reminders,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $user = $request->user();
        $isAdmin = $user->role === 'admin';

        $validated = $request->validate([
            'title' => 'required|string|max:255',
            'description' => 'nullable|string|max:1000',
            'reminder_date' => 'required|date',
            'reminder_time' => 'nullable|string|max:10',
            'color' => 'nullable|string|in:blue,emerald,amber,purple,rose,indigo',
            'is_global' => 'nullable|boolean',
            'audience' => 'nullable|string|in:all,teacher,student',
        ]);

        $isGlobal = $isAdmin && !empty($validated['is_global']);
        $audience = $isGlobal ? ($validated['audience'] ?? 'all') : 'all';

        $reminder = PersonalReminder::create([
            'user_id' => $user->id,
            'title' => $validated['title'],
            'description' => $validated['description'] ?? null,
            'reminder_date' => $validated['reminder_date'],
            'reminder_time' => $validated['reminder_time'] ?? null,
            'color' => $validated['color'] ?? ($isGlobal ? 'indigo' : 'blue'),
            'is_completed' => false,
            'is_global' => $isGlobal,
            'audience' => $audience,
            'creator_role' => $user->role,
        ]);

        $reminder->load('user:id,name,role');

        return response()->json([
            'data' => $reminder,
            'message' => $isGlobal ? 'Agenda pengumuman sekolah berhasil disiarkan.' : 'Pengingat berhasil dibuat.',
        ], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $user = $request->user();
        $isAdmin = $user->role === 'admin';

        if ($isAdmin) {
            $reminder = PersonalReminder::where('id', $id)
                ->where(function ($q) use ($user) {
                    $q->where('user_id', $user->id)->orWhere('is_global', true);
                })
                ->firstOrFail();
        } else {
            $reminder = PersonalReminder::where('id', $id)
                ->where('user_id', $user->id)
                ->where('is_global', false)
                ->firstOrFail();
        }

        $validated = $request->validate([
            'title' => 'sometimes|required|string|max:255',
            'description' => 'nullable|string|max:1000',
            'reminder_date' => 'sometimes|required|date',
            'reminder_time' => 'nullable|string|max:10',
            'color' => 'nullable|string|in:blue,emerald,amber,purple,rose,indigo',
            'is_completed' => 'sometimes|boolean',
            'is_global' => 'nullable|boolean',
            'audience' => 'nullable|string|in:all,teacher,student',
        ]);

        if (! $isAdmin) {
            unset($validated['is_global'], $validated['audience']);
        }

        $reminder->update($validated);
        $reminder->load('user:id,name,role');

        return response()->json([
            'data' => $reminder,
            'message' => 'Agenda berhasil diperbarui.',
        ]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $user = $request->user();
        $isAdmin = $user->role === 'admin';

        if ($isAdmin) {
            $reminder = PersonalReminder::where('id', $id)
                ->where(function ($q) use ($user) {
                    $q->where('user_id', $user->id)->orWhere('is_global', true);
                })
                ->firstOrFail();
        } else {
            $reminder = PersonalReminder::where('id', $id)
                ->where('user_id', $user->id)
                ->where('is_global', false)
                ->firstOrFail();
        }

        $reminder->delete();

        return response()->json([
            'message' => 'Agenda berhasil dihapus.',
        ]);
    }
}
