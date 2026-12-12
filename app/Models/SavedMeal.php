<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SavedMeal extends Model
{
    protected $fillable = ['user_id', 'title', 'calories', 'protein_g', 'carbs_g', 'fat_g', 'nutrition_details', 'items'];

    protected function casts(): array
    {
        return [
            'protein_g' => 'float',
            'carbs_g' => 'float',
            'fat_g' => 'float',
            'nutrition_details' => 'array',
            'items' => 'array',
        ];
    }
}
