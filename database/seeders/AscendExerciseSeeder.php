<?php

namespace Database\Seeders;

use App\Models\Exercise;
use Illuminate\Database\Seeder;

class AscendExerciseSeeder extends Seeder
{
    public function run(): void
    {
        $exercises = [
            // CHEST (12)
            ['Bench Press (Barbell)', 'barbell', 'chest', ['front_delts', 'triceps']],
            ['Incline Barbell Press', 'barbell', 'chest', ['front_delts', 'triceps']],
            ['Incline Dumbbell Press', 'dumbbell', 'chest', ['front_delts', 'triceps']],
            ['Flat Dumbbell Press', 'dumbbell', 'chest', ['front_delts', 'triceps']],
            ['Chest Press Machine', 'machine', 'chest', ['front_delts', 'triceps']],
            ['Incline Chest Press Machine', 'machine', 'chest', ['front_delts', 'triceps']],
            ['Decline Chest Press Machine', 'machine', 'chest', ['triceps', 'front_delts']],
            ['Pec Deck Fly Machine', 'machine', 'chest', ['front_delts']],
            ['Smith Machine Incline Press', 'machine', 'chest', ['front_delts', 'triceps']],
            ['Cable Chest Fly', 'cable', 'chest', ['front_delts']],
            ['Low-to-High Cable Fly', 'cable', 'chest', ['front_delts']],
            ['Weighted Dips', 'bodyweight', 'chest', ['triceps', 'front_delts']],

            // BACK & LATS (14)
            ['Pull-Up', 'bodyweight', 'lats', ['upper_back', 'biceps', 'forearms']],
            ['Assisted Pull-Up Machine', 'machine', 'lats', ['upper_back', 'biceps']],
            ['Lat Pulldown', 'cable', 'lats', ['biceps', 'upper_back']],
            ['Close-Grip Lat Pulldown', 'cable', 'lats', ['biceps', 'upper_back']],
            ['Single-Arm Lat Pulldown', 'cable', 'lats', ['biceps', 'upper_back']],
            ['Iso-Lateral Lat Pulldown Machine', 'machine', 'lats', ['biceps', 'upper_back']],
            ['Machine Pullover', 'machine', 'lats', ['chest', 'triceps']],
            ['Straight-Arm Cable Pulldown', 'cable', 'lats', ['triceps']],
            ['Barbell Row', 'barbell', 'upper_back', ['lats', 'rear_delts', 'biceps', 'lower_back']],
            ['Seated Cable Row', 'cable', 'upper_back', ['lats', 'biceps', 'rear_delts']],
            ['Chest-Supported Row Machine', 'machine', 'upper_back', ['lats', 'rear_delts', 'biceps']],
            ['T-Bar Row Machine', 'machine', 'upper_back', ['lats', 'rear_delts', 'lower_back']],
            ['Iso-Lateral High Row Machine', 'machine', 'upper_back', ['lats', 'biceps', 'rear_delts']],
            ['Chest-Supported DB Row', 'dumbbell', 'upper_back', ['lats', 'rear_delts']],
            ['Back Extension', 'bodyweight', 'lower_back', ['glutes', 'hamstrings']],
            ['Back Extension Machine', 'machine', 'lower_back', ['glutes', 'hamstrings']],

            // SHOULDERS (11)
            ['Overhead Barbell Press', 'barbell', 'front_delts', ['side_delts', 'triceps']],
            ['Seated DB Shoulder Press', 'dumbbell', 'front_delts', ['side_delts', 'triceps']],
            ['Shoulder Press Machine', 'machine', 'front_delts', ['side_delts', 'triceps']],
            ['Smith Machine Overhead Press', 'machine', 'front_delts', ['side_delts', 'triceps']],
            ['Cable Front Raise', 'cable', 'front_delts', ['side_delts']],
            ['DB Lateral Raise', 'dumbbell', 'side_delts', ['front_delts']],
            ['Cable Lateral Raise', 'cable', 'side_delts', []],
            ['Lateral Raise Machine', 'machine', 'side_delts', ['front_delts']],
            ['Reverse Pec Deck', 'machine', 'rear_delts', ['upper_back']],
            ['Face Pull', 'cable', 'rear_delts', ['upper_back']],
            ['Cable Rear Delt Fly', 'cable', 'rear_delts', ['upper_back']],

            // BICEPS & FOREARMS (9)
            ['Incline DB Curl', 'dumbbell', 'biceps', ['forearms']],
            ['EZ-Bar Curl', 'barbell', 'biceps', ['forearms']],
            ['Hammer Curl', 'dumbbell', 'biceps', ['forearms']],
            ['Preacher Curl Machine', 'machine', 'biceps', ['forearms']],
            ['Seated Bicep Curl Machine', 'machine', 'biceps', ['forearms']],
            ['Cable Bicep Curl', 'cable', 'biceps', ['forearms']],
            ['Cable Rope Hammer Curl', 'cable', 'biceps', ['forearms']],
            ['High Cable Bicep Curl', 'cable', 'biceps', ['forearms']],
            ['Reverse Cable Curl', 'cable', 'forearms', ['biceps']],

            // TRICEPS (8)
            ['Tricep Rope Pushdown', 'cable', 'triceps', []],
            ['Straight-Bar Cable Pushdown', 'cable', 'triceps', []],
            ['Single-Arm Cable Pushdown', 'cable', 'triceps', []],
            ['Overhead Cable Tricep Ext', 'cable', 'triceps', []],
            ['Tricep Dip Machine', 'machine', 'triceps', ['chest', 'front_delts']],
            ['Seated Tricep Extension Machine', 'machine', 'triceps', []],
            ['Skull Crushers', 'barbell', 'triceps', []],
            ['Close-Grip Bench Press', 'barbell', 'triceps', ['chest', 'front_delts']],

            // QUADS (10)
            ['Barbell Back Squat', 'barbell', 'quads', ['glutes', 'lower_back']],
            ['Smith Machine Squat', 'machine', 'quads', ['glutes']],
            ['Hack Squat Machine', 'machine', 'quads', ['glutes']],
            ['Pendulum Squat Machine', 'machine', 'quads', ['glutes']],
            ['V-Squat Machine', 'machine', 'quads', ['glutes']],
            ['Leg Press', 'machine', 'quads', ['glutes']],
            ['Horizontal Leg Press Machine', 'machine', 'quads', ['glutes']],
            ['Leg Extension', 'machine', 'quads', []],
            ['Bulgarian Split Squat', 'dumbbell', 'quads', ['glutes', 'hamstrings']],
            ['Walking Lunges', 'dumbbell', 'quads', ['glutes', 'hamstrings']],

            // HAMSTRINGS & GLUTES (10)
            ['Romanian Deadlift (RDL)', 'barbell', 'hamstrings', ['glutes', 'lower_back']],
            ['Dumbbell RDL', 'dumbbell', 'hamstrings', ['glutes', 'lower_back']],
            ['Seated Leg Curl', 'machine', 'hamstrings', []],
            ['Lying Leg Curl Machine', 'machine', 'hamstrings', []],
            ['Standing Single-Leg Curl Machine', 'machine', 'hamstrings', []],
            ['Hip Thrust (Barbell)', 'barbell', 'glutes', ['hamstrings']],
            ['Hip Thrust Machine', 'machine', 'glutes', ['hamstrings']],
            ['Glute Kickback Machine', 'machine', 'glutes', ['hamstrings']],
            ['Hip Abduction Machine', 'machine', 'glutes', []],
            ['Hip Adduction Machine', 'machine', 'quads', ['glutes']],

            // CALVES (4)
            ['Standing Calf Raise', 'machine', 'calves', []],
            ['Seated Calf Raise Machine', 'machine', 'calves', []],
            ['Leg Press Calf Raise', 'machine', 'calves', []],
            ['Smith Machine Calf Raise', 'machine', 'calves', []],

            // CORE / ABS (6)
            ['Ab Crunch Machine', 'machine', 'abs', []],
            ['Torso Rotation Machine', 'machine', 'abs', []],
            ['Cable Crunch', 'cable', 'abs', []],
            ['Hanging Leg Raise', 'bodyweight', 'abs', ['forearms']],
            ['Captain Chair Knee Raise', 'machine', 'abs', []],
            ['Decline Weighted Crunch', 'bodyweight', 'abs', []],
        ];

        foreach ($exercises as [$name, $equipment, $primary, $secondary]) {
            Exercise::updateOrCreate(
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
