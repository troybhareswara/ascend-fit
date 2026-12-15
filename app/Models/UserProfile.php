<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class UserProfile extends Model
{
    protected $fillable = [
        'user_id', 'sex', 'age', 'height_cm', 'starting_weight_kg', 'current_weight_kg', 'target_weight_kg',
        'body_fat_pct', 'activity_level', 'weekly_gym_days', 'gym_days', 'gym_schedule', 'goal_mode', 'weekly_rate_kg',
        'bmr', 'tdee', 'target_calories', 'target_protein_g', 'target_carbs_g',
        'target_fat_g', 'target_water_ml', 'muscle_volume_targets',
    ];

    protected function casts(): array
    {
        return [
            'height_cm' => 'float',
            'starting_weight_kg' => 'float',
            'current_weight_kg' => 'float',
            'target_weight_kg' => 'float',
            'body_fat_pct' => 'float',
            'weekly_rate_kg' => 'float',
            'gym_days' => 'array',
            'gym_schedule' => 'array',
            'muscle_volume_targets' => 'array',
        ];
    }

    /**
     * Returns ISO weekdays (1=Mon .. 7=Sun) the user prefers to train.
     */
    public function preferredGymDays(): array
    {
        if (is_array($this->gym_schedule) && count($this->gym_schedule) > 0) {
            $days = [];
            foreach ($this->gym_schedule as $dayKey => $assignment) {
                $d = (int) $dayKey;
                if ($d >= 1 && $d <= 7 && $assignment !== null && $assignment !== '' && $assignment !== 'rest') {
                    $days[] = $d;
                }
            }
            $days = array_values(array_unique($days));
            sort($days);

            return $days;
        }

        if (is_array($this->gym_days) && count($this->gym_days) > 0) {
            $days = array_values(array_unique(array_filter(
                array_map('intval', $this->gym_days),
                static fn (int $d) => $d >= 1 && $d <= 7
            )));
            sort($days);
            if (count($days) > 0) {
                return $days;
            }
        }

        return self::defaultGymDaysForCount((int) ($this->weekly_gym_days ?: 4));
    }

    /**
     * Returns a normalized 1..7 map of weekday -> routine_id (int) | 'quick' | null (rest).
     */
    public function weeklyScheduleMap(array $fallbackRoutineIds = []): array
    {
        $map = [];
        for ($d = 1; $d <= 7; $d++) {
            $map[$d] = null;
        }

        if (is_array($this->gym_schedule) && count($this->gym_schedule) > 0) {
            foreach ($this->gym_schedule as $dayKey => $val) {
                $d = (int) $dayKey;
                if ($d < 1 || $d > 7) {
                    continue;
                }
                if ($val === 'quick') {
                    $map[$d] = 'quick';
                } elseif (is_numeric($val) && (int) $val > 0) {
                    $map[$d] = (int) $val;
                } else {
                    $map[$d] = null;
                }
            }

            return $map;
        }

        // Default auto-rotation across preferred gym days if user hasn't mapped routines yet
        $days = $this->preferredGymDays();
        foreach ($days as $idx => $d) {
            if (count($fallbackRoutineIds) > 0) {
                $map[$d] = (int) $fallbackRoutineIds[$idx % count($fallbackRoutineIds)];
            } else {
                $map[$d] = 'quick';
            }
        }

        return $map;
    }

    public static function defaultGymDaysForCount(int $count): array
    {
        return match (max(1, min(7, $count))) {
            1 => [1],
            2 => [1, 4],
            3 => [1, 3, 5],
            4 => [1, 2, 4, 5],
            5 => [1, 2, 3, 5, 6],
            6 => [1, 2, 3, 4, 5, 6],
            default => [1, 2, 3, 4, 5, 6, 7],
        };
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
