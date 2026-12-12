<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Exercise extends Model
{
    protected $fillable = ['user_id', 'name', 'equipment', 'primary_muscle', 'secondary_muscles'];

    protected function casts(): array
    {
        return [
            'secondary_muscles' => 'array',
        ];
    }
}
