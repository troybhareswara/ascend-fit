<?php

namespace App\Http\Controllers;

use App\Models\UserIntegration;
use App\Services\AnalyticsService;
use App\Services\GeminiService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class SettingsController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        $routines = $user->routines()->select('id', 'name', 'muscles_summary')->get();
        $routineIds = $routines->pluck('id')->all();

        $scheduleMap = $user->profile
            ? $user->profile->weeklyScheduleMap($routineIds)
            : [1 => null, 2 => null, 3 => null, 4 => null, 5 => null, 6 => null, 7 => null];

        // Normalize keys as strings "1".."7" with value "rest" | "quick" | "<routine_id>"
        $formattedSchedule = [];
        for ($d = 1; $d <= 7; $d++) {
            $val = $scheduleMap[$d] ?? null;
            if (is_int($val) && ! in_array($val, $routineIds, true)) {
                $val = $routineIds[0] ?? 'quick';
            }
            $formattedSchedule[(string) $d] = $val === null ? 'rest' : (string) $val;
        }

        return Inertia::render('Settings/Index', [
            'routines' => $routines,
            'weeklySchedule' => $formattedSchedule,
        ]);
    }

    public function saveGemini(Request $request, GeminiService $gemini): RedirectResponse
    {
        $data = $request->validate([
            'gemini_api_key' => ['nullable', 'string', 'min:20', 'max:200'],
            'gemini_vision_model' => ['nullable', 'string', 'max:100'],
            'gemini_chat_model' => ['nullable', 'string', 'max:100'],
        ]);

        $integration = UserIntegration::firstOrCreate(['user_id' => $request->user()->id]);
        $apiKeyToCheck = ! empty($data['gemini_api_key']) ? trim($data['gemini_api_key']) : $integration->gemini_api_key;

        if (! $apiKeyToCheck) {
            return back()->with('error', 'Enter your Gemini API key from Google AI Studio first.');
        }

        try {
            $detected = $gemini->detectAccountModels($apiKeyToCheck);

            $integration->update([
                'gemini_api_key' => $apiKeyToCheck,
                'gemini_available_models' => $detected['models'],
                'gemini_vision_model' => $data['gemini_vision_model'] ?: $detected['recommended_vision'],
                'gemini_chat_model' => $data['gemini_chat_model'] ?: $detected['recommended_chat'],
            ]);

            $count = count($detected['models']);

            return back()->with('success', "Gemini connected! {$count} active models detected · Vision: {$integration->gemini_vision_model} · Chat: {$integration->gemini_chat_model}");
        } catch (\Throwable $e) {
            return back()->with('error', 'Gemini connection failed: '.$e->getMessage());
        }
    }

    public function saveSchedule(Request $request): RedirectResponse
    {
        $user = $request->user();
        $profile = $user->profile;

        // Supports full per-day routine mapping (`gym_schedule`) OR simple `gym_days` array
        if ($request->has('gym_schedule')) {
            $data = $request->validate([
                'gym_schedule' => ['required', 'array'],
            ]);

            $validRoutineIds = $user->routines()->pluck('id')->all();
            $normalizedSchedule = [];
            $activeDays = [];

            for ($d = 1; $d <= 7; $d++) {
                $raw = $data['gym_schedule'][(string) $d] ?? $data['gym_schedule'][$d] ?? 'rest';
                if ($raw === null || $raw === '' || $raw === 'rest') {
                    $normalizedSchedule[(string) $d] = null;
                } elseif ($raw === 'quick') {
                    $normalizedSchedule[(string) $d] = 'quick';
                    $activeDays[] = $d;
                } elseif (is_numeric($raw) && in_array((int) $raw, $validRoutineIds, true)) {
                    $normalizedSchedule[(string) $d] = (int) $raw;
                    $activeDays[] = $d;
                } else {
                    $normalizedSchedule[(string) $d] = null;
                }
            }

            if ($profile) {
                $profile->update([
                    'gym_schedule' => $normalizedSchedule,
                    'gym_days' => $activeDays,
                    'weekly_gym_days' => max(1, count($activeDays)),
                ]);
            }

            $count = count($activeDays);
            AnalyticsService::forgetAiContextCache($user->id);

            return back()->with('success', "Weekly routine schedule saved ({$count} gym ".($count === 1 ? 'day' : 'days').' / week).');
        }

        $data = $request->validate([
            'gym_days' => ['required', 'array', 'min:1', 'max:7'],
            'gym_days.*' => ['integer', 'min:1', 'max:7'],
        ]);

        $days = array_values(array_unique(array_map('intval', $data['gym_days'])));
        sort($days);

        if ($profile) {
            $profile->update([
                'gym_days' => $days,
                'gym_schedule' => null,
                'weekly_gym_days' => count($days),
            ]);
        }

        $names = [1 => 'Mon', 2 => 'Tue', 3 => 'Wed', 4 => 'Thu', 5 => 'Fri', 6 => 'Sat', 7 => 'Sun'];
        $label = implode(', ', array_map(fn ($d) => $names[$d], $days));
        AnalyticsService::forgetAiContextCache($user->id);

        return back()->with('success', "Training schedule saved: {$label} (".count($days).'x / week).');
    }
}
