<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class WeightLog extends Model
{
    protected $fillable = ['user_id', 'logged_date', 'weight_kg', 'body_fat_pct'];

    protected function casts(): array
    {
        return [
            'logged_date' => 'date:Y-m-d',
            'weight_kg' => 'float',
            'body_fat_pct' => 'float',
        ];
    }
}
