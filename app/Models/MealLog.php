<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MealLog extends Model
{
    protected $fillable = [
        'user_id', 'logged_date', 'meal_slot', 'title', 'source',
        'portion_multiplier', 'calories', 'protein_g', 'carbs_g', 'fat_g',
        'nutrition_details', 'items', 'context_note', 'ai_confidence', 'photo_path',
    ];

    protected function casts(): array
    {
        return [
            'logged_date' => 'date:Y-m-d',
            'portion_multiplier' => 'float',
            'protein_g' => 'float',
            'carbs_g' => 'float',
            'fat_g' => 'float',
            'nutrition_details' => 'array',
            'items' => 'array',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
