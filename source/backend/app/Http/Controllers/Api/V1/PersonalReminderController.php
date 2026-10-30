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
        $userId = $request->user()->id;
        $query = PersonalReminder::where('user_id', $userId);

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
        $validated = $request->validate([
            'title' => 'required|string|max:255',
            'description' => 'nullable|string|max:1000',
            'reminder_date' => 'required|date',
            'reminder_time' => 'nullable|string|max:10',
            'color' => 'nullable|string|in:blue,emerald,amber,purple,rose',
        ]);

        $reminder = PersonalReminder::create([
            'user_id' => $request->user()->id,
            'title' => $validated['title'],
            'description' => $validated['description'] ?? null,
            'reminder_date' => $validated['reminder_date'],
            'reminder_time' => $validated['reminder_time'] ?? null,
            'color' => $validated['color'] ?? 'blue',
            'is_completed' => false,
        ]);

        return response()->json([
            'data' => $reminder,
            'message' => 'Pengingat berhasil dibuat.',
        ], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $reminder = PersonalReminder::where('id', $id)
            ->where('user_id', $request->user()->id)
            ->firstOrFail();

        $validated = $request->validate([
            'title' => 'sometimes|required|string|max:255',
            'description' => 'nullable|string|max:1000',
            'reminder_date' => 'sometimes|required|date',
            'reminder_time' => 'nullable|string|max:10',
            'color' => 'nullable|string|in:blue,emerald,amber,purple,rose',
            'is_completed' => 'sometimes|boolean',
        ]);

        $reminder->update($validated);

        return response()->json([
            'data' => $reminder,
            'message' => 'Pengingat berhasil diperbarui.',
        ]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $reminder = PersonalReminder::where('id', $id)
            ->where('user_id', $request->user()->id)
            ->firstOrFail();

        $reminder->delete();

        return response()->json([
            'message' => 'Pengingat berhasil dihapus.',
        ]);
    }
}
