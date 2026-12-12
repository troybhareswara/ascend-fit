<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class AiInsightCache extends Model
{
    protected $table = 'ai_insights_cache';

    protected $fillable = ['user_id', 'insight_date', 'message'];

    protected function casts(): array
    {
        return ['insight_date' => 'date:Y-m-d'];
    }
}
