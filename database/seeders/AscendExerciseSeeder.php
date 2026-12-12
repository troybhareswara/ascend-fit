<?php

namespace Database\Seeders;

use App\Models\Exercise;
use Illuminate\Database\Seeder;

class AscendExerciseSeeder extends Seeder
{
    public function run(): void
    {
        $exercises = [
            // Chest
            ['Bench Press (Barbell)', 'barbell', 'chest', ['front_delts', 'triceps']],
            ['Incline Barbell Press', 'barbell', 'chest', ['front_delts', 'triceps']],
            ['Incline Dumbbell Press', 'dumbbell', 'chest', ['front_delts', 'triceps']],
            ['Cable Chest Fly', 'cable', 'chest', ['front_delts']],
            ['Weighted Dips', 'bodyweight', 'chest', ['triceps', 'front_delts']],
            // Back
            ['Pull-Up', 'bodyweight', 'lats', ['upper_back', 'biceps', 'forearms']],
            ['Lat Pulldown', 'cable', 'lats', ['biceps', 'upper_back']],
            ['Barbell Row', 'barbell', 'upper_back', ['lats', 'rear_delts', 'biceps', 'lower_back']],
            ['Seated Cable Row', 'cable', 'upper_back', ['lats', 'biceps', 'rear_delts']],
            ['Chest-Supported DB Row', 'dumbbell', 'upper_back', ['lats', 'rear_delts']],
            ['Face Pull', 'cable', 'rear_delts', ['upper_back']],
            ['Back Extension', 'bodyweight', 'lower_back', ['glutes', 'hamstrings']],
            // Shoulders
            ['Overhead Barbell Press', 'barbell', 'front_delts', ['side_delts', 'triceps']],
            ['Seated DB Shoulder Press', 'dumbbell', 'front_delts', ['side_delts', 'triceps']],
            ['DB Lateral Raise', 'dumbbell', 'side_delts', ['front_delts']],
            ['Cable Lateral Raise', 'cable', 'side_delts', []],
            ['Reverse Pec Deck', 'machine', 'rear_delts', ['upper_back']],
            // Arms
            ['Incline DB Curl', 'dumbbell', 'biceps', ['forearms']],
            ['EZ-Bar Curl', 'barbell', 'biceps', ['forearms']],
            ['Hammer Curl', 'dumbbell', 'biceps', ['forearms']],
            ['Tricep Rope Pushdown', 'cable', 'triceps', []],
            ['Overhead Cable Tricep Ext', 'cable', 'triceps', []],
            ['Skull Crushers', 'barbell', 'triceps', []],
            // Legs
            ['Barbell Back Squat', 'barbell', 'quads', ['glutes', 'lower_back']],
            ['Leg Press', 'machine', 'quads', ['glutes']],
            ['Bulgarian Split Squat', 'dumbbell', 'quads', ['glutes', 'hamstrings']],
            ['Leg Extension', 'machine', 'quads', []],
            ['Romanian Deadlift (RDL)', 'barbell', 'hamstrings', ['glutes', 'lower_back']],
            ['Seated Leg Curl', 'machine', 'hamstrings', []],
            ['Hip Thrust (Barbell)', 'barbell', 'glutes', ['hamstrings']],
            ['Standing Calf Raise', 'machine', 'calves', []],
            // Core
            ['Hanging Leg Raise', 'bodyweight', 'abs', ['forearms']],
            ['Cable Crunch', 'cable', 'abs', []],
        ];

        foreach ($exercises as [$name, $equipment, $primary, $secondary]) {
            Exercise::firstOrCreate(
                ['name' => $name, 'user_id' => null],
                [
                    'equipment' => $equipment,
                    'primary_muscle' => $primary,
                    'secondary_muscles' => $secondary,
                ]
            );
        }
    }
}
