<?php

namespace App\Services;

use App\Models\Exercise;
use App\Models\Routine;
use App\Models\RoutineExercise;
use App\Models\User;

class NutritionCalculator
{
    public function calculate(array $input): array
    {
        $sex = $input['sex'] ?? 'male';
        $age = (int) ($input['age'] ?? 24);
        $height = (float) ($input['height_cm'] ?? 175);
        $weight = (float) ($input['current_weight_kg'] ?? 75);
        $activity = $input['activity_level'] ?? 'moderate';
        $goalMode = $input['goal_mode'] ?? 'cut';

        // Mifflin-St Jeor BMR
        $bmr = (int) round(
            (10 * $weight) + (6.25 * $height) - (5 * $age) + ($sex === 'male' ? 5 : -161)
        );

        $multipliers = [
            'sedentary' => 1.2,
            'light' => 1.375,
            'moderate' => 1.55,
            'very_active' => 1.725,
        ];
        $tdee = (int) round($bmr * ($multipliers[$activity] ?? 1.55));

        $rate = match ($goalMode) {
            'cut' => (float) ($input['weekly_rate_kg'] ?? -0.5),
            'bulk' => (float) ($input['weekly_rate_kg'] ?? 0.25),
            'recomp' => 0.0,
            default => 0.0,
        };

        $calorieDelta = match ($goalMode) {
            'cut' => (int) round($rate * 1100), // ~-500 for -0.45 to -0.5 kg/wk
            'bulk' => (int) round($rate * 1100),
            'recomp' => -150,
            default => 0,
        };

        $targetCalories = max(1300, $tdee + $calorieDelta);

        // Lifter-optimized protein (2.2g/kg cut/recomp, 2.0g/kg bulk/maintain)
        $proteinPerKg = in_array($goalMode, ['cut', 'recomp'], true) ? 2.2 : 2.0;
        $targetProtein = (int) round($weight * $proteinPerKg);
        $targetFat = (int) round(($targetCalories * 0.26) / 9);
        $remainingCarbsKcal = max(200, $targetCalories - ($targetProtein * 4) - ($targetFat * 9));
        $targetCarbs = (int) round($remainingCarbsKcal / 4);

        // Hydration: ~38ml/kg + gym buffer, rounded to nearest 250ml
        $waterRaw = ($weight * 38) + 250;
        $targetWater = (int) (round($waterRaw / 250) * 250);

        return [
            'bmr' => $bmr,
            'tdee' => $tdee,
            'weekly_rate_kg' => $rate,
            'target_calories' => $targetCalories,
            'target_protein_g' => $targetProtein,
            'target_carbs_g' => $targetCarbs,
            'target_fat_g' => $targetFat,
            'target_water_ml' => max(2000, $targetWater),
        ];
    }

    public function seedDefaultRoutinesForUser(User $user): void
    {
        if ($user->routines()->exists()) {
            return;
        }

        $exerciseMap = Exercise::whereNull('user_id')->pluck('id', 'name');
        if ($exerciseMap->isEmpty()) {
            return;
        }

        $templates = [
            [
                'name' => 'Push Day A',
                'muscles_summary' => 'Chest · Front/Side Delts · Triceps',
                'estimated_minutes' => 55,
                'exercises' => [
                    ['Incline Barbell Press', 4, '6-8', 120],
                    ['Incline Dumbbell Press', 3, '8-10', 90],
                    ['Seated DB Shoulder Press', 3, '8-10', 90],
                    ['DB Lateral Raise', 4, '12-15', 60],
                    ['Cable Chest Fly', 3, '12-15', 60],
                    ['Tricep Rope Pushdown', 3, '10-12', 60],
                ],
            ],
            [
                'name' => 'Pull Day B',
                'muscles_summary' => 'Lats · Upper Back · Rear Delts · Biceps',
                'estimated_minutes' => 50,
                'exercises' => [
                    ['Pull-Up', 4, '6-10', 120],
                    ['Barbell Row', 4, '8-10', 105],
                    ['Seated Cable Row', 3, '10-12', 90],
                    ['Face Pull', 3, '12-15', 60],
                    ['Incline DB Curl', 3, '10-12', 60],
                    ['Hammer Curl', 3, '10-12', 60],
                ],
            ],
            [
                'name' => 'Legs & Core',
                'muscles_summary' => 'Quads · Hamstrings · Glutes · Calves · Abs',
                'estimated_minutes' => 60,
                'exercises' => [
                    ['Barbell Back Squat', 4, '6-8', 150],
                    ['Romanian Deadlift (RDL)', 4, '8-10', 120],
                    ['Bulgarian Split Squat', 3, '8-10', 90],
                    ['Seated Leg Curl', 3, '10-12', 75],
                    ['Standing Calf Raise', 4, '12-15', 60],
                    ['Hanging Leg Raise', 3, '12-15', 60],
                ],
            ],
        ];

        foreach ($templates as $idx => $tpl) {
            $routine = Routine::create([
                'user_id' => $user->id,
                'name' => $tpl['name'],
                'muscles_summary' => $tpl['muscles_summary'],
                'estimated_minutes' => $tpl['estimated_minutes'],
                'sort_order' => $idx,
            ]);

            foreach ($tpl['exercises'] as $eIdx => [$exName, $sets, $reps, $rest]) {
                $exId = $exerciseMap[$exName] ?? null;
                if (! $exId) {
                    continue;
                }
                RoutineExercise::create([
                    'routine_id' => $routine->id,
                    'exercise_id' => $exId,
                    'target_sets' => $sets,
                    'target_reps' => $reps,
                    'rest_seconds' => $rest,
                    'sort_order' => $eIdx,
                ]);
            }
        }
    }
}
