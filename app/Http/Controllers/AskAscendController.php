<?php

namespace App\Http\Controllers;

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
}
