<?php

namespace App\Http\Controllers;

use App\Models\UserIntegration;
use App\Models\UserProfile;
use App\Models\WeightLog;
use App\Services\AnalyticsService;
use App\Services\NutritionCalculator;
use Carbon\Carbon;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class OnboardingController extends Controller
{
    public function show(Request $request): Response
    {
        return Inertia::render('Onboarding/Index', [
            'existingProfile' => $request->user()->profile,
        ]);
    }

    public function store(Request $request, NutritionCalculator $calculator): RedirectResponse
    {
        $data = $request->validate([
            'sex' => ['required', 'in:male,female'],
            'age' => ['required', 'integer', 'min:13', 'max:99'],
            'height_cm' => ['required', 'numeric', 'min:100', 'max:250'],
            'current_weight_kg' => ['required', 'numeric', 'min:30', 'max:250'],
            'target_weight_kg' => ['nullable', 'numeric', 'min:30', 'max:250'],
            'body_fat_pct' => ['nullable', 'numeric', 'min:4', 'max:60'],
            'activity_level' => ['required', 'in:sedentary,light,moderate,very_active'],
            'weekly_gym_days' => ['nullable', 'integer', 'min:1', 'max:7'],
            'gym_days' => ['nullable', 'array', 'min:1', 'max:7'],
            'gym_days.*' => ['integer', 'min:1', 'max:7'],
            'goal_mode' => ['required', 'in:cut,bulk,recomp,maintain'],
            'weekly_rate_kg' => ['nullable', 'numeric', 'min:-1.5', 'max:1.0'],
            'target_calories' => ['nullable', 'integer', 'min:1200', 'max:6500'],
            'target_protein_g' => ['nullable', 'integer', 'min:40', 'max:400'],
            'target_carbs_g' => ['nullable', 'integer', 'min:20', 'max:800'],
            'target_fat_g' => ['nullable', 'integer', 'min:20', 'max:250'],
            'target_water_ml' => ['nullable', 'integer', 'min:1000', 'max:8000'],
        ]);

        $gymDays = ! empty($data['gym_days'])
            ? array_values(array_unique(array_map('intval', $data['gym_days'])))
            : UserProfile::defaultGymDaysForCount((int) ($data['weekly_gym_days'] ?? 4));
        sort($gymDays);
        $weeklyDaysCount = count($gymDays);

        $plan = $calculator->calculate($data);
        $user = $request->user();

        UserProfile::updateOrCreate(
            ['user_id' => $user->id],
            [
                'sex' => $data['sex'],
                'age' => $data['age'],
                'height_cm' => $data['height_cm'],
                'current_weight_kg' => $data['current_weight_kg'],
                'target_weight_kg' => $data['target_weight_kg'] ?? $data['current_weight_kg'],
                'body_fat_pct' => $data['body_fat_pct'] ?? null,
                'activity_level' => $data['activity_level'],
                'weekly_gym_days' => $weeklyDaysCount,
                'gym_days' => $gymDays,
                'goal_mode' => $data['goal_mode'],
                'weekly_rate_kg' => $plan['weekly_rate_kg'],
                'bmr' => $plan['bmr'],
                'tdee' => $plan['tdee'],
                'target_calories' => $data['target_calories'] ?? $plan['target_calories'],
                'target_protein_g' => $data['target_protein_g'] ?? $plan['target_protein_g'],
                'target_carbs_g' => $data['target_carbs_g'] ?? $plan['target_carbs_g'],
                'target_fat_g' => $data['target_fat_g'] ?? $plan['target_fat_g'],
                'target_water_ml' => $data['target_water_ml'] ?? $plan['target_water_ml'],
                'muscle_volume_targets' => UserProfile::defaultMuscleTargets(),
            ]
        );

        // Seed initial Day-1 baseline weight log only if user has no daily weight logs yet
        if ($user->weightLogs()->doesntExist()) {
            WeightLog::create([
                'user_id' => $user->id,
                'logged_date' => Carbon::today()->toDateString(),
                'weight_kg' => $data['current_weight_kg'],
                'body_fat_pct' => $data['body_fat_pct'] ?? null,
            ]);
        }

        UserIntegration::firstOrCreate(['user_id' => $user->id]);
        $calculator->seedDefaultRoutinesForUser($user);

        if (is_null($user->onboarding_completed_at)) {
            $user->forceFill(['onboarding_completed_at' => now()])->save();
        }

        AnalyticsService::forgetAiContextCache($user->id);

        return redirect()->route('today')->with('success', 'Your body profile and Ascend targets are ready.');
    }
}
