<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class StravaActivity extends Model
{
    protected $fillable = ['user_id', 'strava_id', 'name', 'sport_type', 'distance_km', 'moving_time_sec', 'calories', 'started_at'];

    protected function casts(): array
    {
        return [
            'distance_km' => 'float',
            'started_at' => 'datetime',
        ];
    }
}
