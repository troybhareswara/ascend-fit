<?php

namespace App\Http\Controllers;

use App\Models\Routine;
use App\Models\RoutineExercise;
use App\Services\AnalyticsService;
use App\Services\GeminiService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AskAscendController extends Controller
{
    public function ask(Request $request, GeminiService $gemini, AnalyticsService $analytics): JsonResponse
    {
        $data = $request->validate([
            'question' => ['required', 'string', 'min:2', 'max:500'],
        ]);

        try {
            $snapshot = $analytics->getCompactAiContext($request->user());
            $answer = $gemini->askAscend($request->user(), $data['question'], $snapshot);

            return response()->json($answer);
        } catch (\Throwable $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }

    public function saveRoutine(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:80'],
            'muscles_summary' => ['nullable', 'string', 'max:120'],
            'estimated_minutes' => ['nullable', 'integer', 'min:10', 'max:180'],
            'exercises' => ['required', 'array', 'min:1', 'max:15'],
            'exercises.*.exercise_id' => ['required', 'integer', 'exists:exercises,id'],
            'exercises.*.target_sets' => ['nullable', 'integer', 'min:1', 'max:8'],
            'exercises.*.target_reps' => ['nullable', 'string', 'max:20'],
            'exercises.*.rest_seconds' => ['nullable', 'integer', 'min:30', 'max:300'],
        ]);

        $user = $request->user();

        $routine = Routine::create([
            'user_id' => $user->id,
            'name' => trim($data['name']),
            'muscles_summary' => ! empty($data['muscles_summary']) ? trim($data['muscles_summary']) : 'AI Generated Split',
            'estimated_minutes' => $data['estimated_minutes'] ?? 50,
            'sort_order' => $user->routines()->count(),
        ]);

        foreach ($data['exercises'] as $idx => $ex) {
            RoutineExercise::create([
                'routine_id' => $routine->id,
                'exercise_id' => (int) $ex['exercise_id'],
                'target_sets' => (int) ($ex['target_sets'] ?? 3),
                'target_reps' => ! empty($ex['target_reps']) ? trim($ex['target_reps']) : '8-12',
                'rest_seconds' => (int) ($ex['rest_seconds'] ?? 90),
                'sort_order' => $idx,
            ]);
        }

        return response()->json([
            'routine' => [
                'id' => $routine->id,
                'name' => $routine->name,
                'exercises_count' => count($data['exercises']),
            ],
            'message' => "Added \"{$routine->name}\" to My Routines.",
        ], 201);
    }
}
