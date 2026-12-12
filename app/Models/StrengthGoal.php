<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class StrengthGoal extends Model
{
    protected $fillable = ['user_id', 'exercise_id', 'exercise_name', 'current_kg', 'target_kg', 'target_date'];

    protected function casts(): array
    {
        return [
            'current_kg' => 'float',
            'target_kg' => 'float',
            'target_date' => 'date:Y-m-d',
        ];
    }
}
