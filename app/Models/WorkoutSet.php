<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class WorkoutSet extends Model
{
    protected $fillable = [
        'workout_id', 'exercise_id', 'set_number', 'set_type',
        'weight_kg', 'reps', 'rpe', 'estimated_1rm', 'is_pr', 'completed',
    ];

    protected function casts(): array
    {
        return [
            'weight_kg' => 'float',
            'rpe' => 'float',
            'estimated_1rm' => 'float',
            'is_pr' => 'boolean',
            'completed' => 'boolean',
        ];
    }

    public function workout(): BelongsTo
    {
        return $this->belongsTo(Workout::class);
    }

    public function exercise(): BelongsTo
    {
        return $this->belongsTo(Exercise::class);
    }
}
