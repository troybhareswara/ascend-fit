<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class UserProfile extends Model
{
    protected $fillable = [
        'user_id', 'sex', 'age', 'height_cm', 'current_weight_kg', 'target_weight_kg',
        'body_fat_pct', 'activity_level', 'weekly_gym_days', 'goal_mode', 'weekly_rate_kg',
        'bmr', 'tdee', 'target_calories', 'target_protein_g', 'target_carbs_g',
        'target_fat_g', 'target_water_ml', 'muscle_volume_targets',
    ];

    protected function casts(): array
    {
        return [
            'height_cm' => 'float',
            'current_weight_kg' => 'float',
            'target_weight_kg' => 'float',
            'body_fat_pct' => 'float',
            'weekly_rate_kg' => 'float',
            'muscle_volume_targets' => 'array',
        ];
    }

    public static function defaultMuscleTargets(): array
    {
        return [
            'chest' => 12,
            'upper_back' => 12,
            'lats' => 12,
            'front_delts' => 10,
            'side_delts' => 12,
            'rear_delts' => 10,
            'biceps' => 10,
            'triceps' => 10,
            'forearms' => 6,
            'abs' => 8,
            'lower_back' => 6,
            'quads' => 12,
            'hamstrings' => 10,
            'glutes' => 10,
            'calves' => 8,
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
