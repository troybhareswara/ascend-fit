<?php

namespace App\Http\Controllers;

use App\Models\MealLog;
use App\Models\SavedMeal;
use App\Services\AnalyticsService;
use App\Services\GeminiService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class FuelController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        $date = $request->query('date', Carbon::today()->toDateString());

        $meals = $user->mealLogs()->whereDate('logged_date', $date)->latest()->get();
        $waterMl = (int) $user->hydrationLogs()->whereDate('logged_date', $date)->sum('amount_ml');
        $stravaKcal = (int) $user->stravaActivities()->whereDate('started_at', $date)->sum('calories')
            + (int) $user->runs()->whereDate('started_at', $date)->sum('calories');

        // Aggregate complete nutrition profile
        $microKeys = [
            'fiber_g', 'sugar_g', 'saturated_fat_g', 'unsaturated_fat_g', 'trans_fat_g',
            'cholesterol_mg', 'sodium_mg', 'potassium_mg',
            'vitamin_a_pct', 'vitamin_c_pct', 'vitamin_d_pct', 'vitamin_b12_pct',
            'calcium_pct', 'iron_pct', 'magnesium_pct', 'zinc_pct',
        ];
        $nutritionTotals = array_fill_keys($microKeys, 0.0);

        foreach ($meals as $meal) {
            $details = $meal->nutrition_details ?? [];
            foreach ($microKeys as $k) {
                $nutritionTotals[$k] += (float) ($details[$k] ?? 0);
            }
        }
        foreach ($nutritionTotals as $k => $val) {
            $nutritionTotals[$k] = round($val, 1);
        }

        return Inertia::render('Fuel/Index', [
            'date' => $date,
            'dateLabel' => Carbon::parse($date)->format('D, M j'),
            'meals' => $meals,
            'savedMeals' => $user->savedMeals()->take(12)->get(),
            'summary' => [
                'calories' => (int) $meals->sum('calories'),
                'protein_g' => round((float) $meals->sum('protein_g'), 1),
                'carbs_g' => round((float) $meals->sum('carbs_g'), 1),
                'fat_g' => round((float) $meals->sum('fat_g'), 1),
                'water_ml' => $waterMl,
                'strava_active_kcal' => $stravaKcal,
                'nutrition_details' => $nutritionTotals,
            ],
        ]);
    }

    public function aiAnalyze(Request $request, GeminiService $gemini): JsonResponse
    {
        @set_time_limit(90);

        $data = $request->validate([
            'mode' => ['required', 'in:photo,label,text'],
            'image_base64' => ['required_if:mode,photo,label', 'nullable', 'string'],
            'mime_type' => ['nullable', 'string'],
            'context_note' => ['nullable', 'string', 'max:250'],
            'text_description' => ['required_if:mode,text', 'nullable', 'string', 'max:400'],
        ]);

        $integration = $request->user()->integration;
        if (! $integration || ! $integration->gemini_api_key) {
            return response()->json([
                'message' => 'Connect your Google Gemini API key in Settings first.',
            ], 422);
        }

        try {
            if ($data['mode'] === 'text') {
                $result = $gemini->analyzeFoodText($integration, $data['text_description']);
            } else {
                $cleanB64 = preg_replace('/^data:image\/[a-zA-Z0-9.+-]+;base64,/', '', $data['image_base64']);
                $result = $gemini->analyzeFoodImage(
                    $integration,
                    $cleanB64,
                    ($data['mime_type'] ?? null) ?: 'image/jpeg',
                    $data['context_note'] ?? null,
                    $data['mode']
                );
            }

            return response()->json([
                'result' => $result,
                'model_used' => $result['model_used'] ?? ($data['mode'] === 'text'
                    ? GeminiService::CHAT_MODEL
                    : $gemini->resolveVisionModel($integration->gemini_vision_model)),
            ]);
        } catch (\Throwable $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }

    public function storeMeal(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'logged_date' => ['nullable', 'date'],
            'meal_slot' => ['required', 'in:breakfast,lunch,dinner,snack'],
            'title' => ['required', 'string', 'max:140'],
            'source' => ['required', 'in:manual,ai_photo,ai_label,ai_text,preset'],
            'portion_multiplier' => ['nullable', 'numeric', 'min:0.25', 'max:5'],
            'calories' => ['required', 'integer', 'min:0', 'max:8000'],
            'protein_g' => ['required', 'numeric', 'min:0', 'max:500'],
            'carbs_g' => ['required', 'numeric', 'min:0', 'max:1000'],
            'fat_g' => ['required', 'numeric', 'min:0', 'max:400'],
            'nutrition_details' => ['nullable', 'array'],
            'items' => ['nullable', 'array'],
            'context_note' => ['nullable', 'string', 'max:250'],
            'ai_confidence' => ['nullable', 'integer', 'min:0', 'max:100'],
            'save_as_preset' => ['nullable', 'boolean'],
        ]);

        $user = $request->user();
        MealLog::create([
            'user_id' => $user->id,
            'logged_date' => $data['logged_date'] ?? Carbon::today()->toDateString(),
            'meal_slot' => $data['meal_slot'],
            'title' => $data['title'],
            'source' => $data['source'],
            'portion_multiplier' => $data['portion_multiplier'] ?? 1.0,
            'calories' => $data['calories'],
            'protein_g' => $data['protein_g'],
            'carbs_g' => $data['carbs_g'],
            'fat_g' => $data['fat_g'],
            'nutrition_details' => $data['nutrition_details'] ?? [],
            'items' => $data['items'] ?? [],
            'context_note' => $data['context_note'] ?? null,
            'ai_confidence' => $data['ai_confidence'] ?? null,
        ]);

        if (! empty($data['save_as_preset'])) {
            SavedMeal::create([
                'user_id' => $user->id,
                'title' => $data['title'],
                'calories' => $data['calories'],
                'protein_g' => $data['protein_g'],
                'carbs_g' => $data['carbs_g'],
                'fat_g' => $data['fat_g'],
                'nutrition_details' => $data['nutrition_details'] ?? [],
                'items' => $data['items'] ?? [],
            ]);
        }

        AnalyticsService::forgetAiContextCache($user->id);

        return back()->with('success', "\"{$data['title']}\" ({$data['calories']} kcal) logged.");
    }

    public function deleteMeal(Request $request, MealLog $meal): RedirectResponse
    {
        abort_unless($meal->user_id === $request->user()->id, 403);
        $meal->delete();
        AnalyticsService::forgetAiContextCache($request->user()->id);

        return back()->with('success', 'Meal entry deleted.');
    }
}
