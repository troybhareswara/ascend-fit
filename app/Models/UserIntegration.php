<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class UserIntegration extends Model
{
    protected $fillable = [
        'user_id',
        'gemini_api_key',
        'gemini_vision_model',
        'gemini_chat_model',
        'gemini_available_models',
        'gemini_tokens_month',
        'strava_athlete_id',
        'strava_athlete_name',
        'strava_access_token',
        'strava_refresh_token',
        'strava_expires_at',
        'strava_auto_post_gym',
        'strava_sync_cardio',
    ];

    protected $hidden = [
        'gemini_api_key',
        'strava_access_token',
        'strava_refresh_token',
    ];

    protected function casts(): array
    {
        return [
            'gemini_api_key' => 'encrypted',
            'strava_access_token' => 'encrypted',
            'strava_refresh_token' => 'encrypted',
            'gemini_available_models' => 'array',
            'strava_expires_at' => 'datetime',
            'strava_auto_post_gym' => 'boolean',
            'strava_sync_cardio' => 'boolean',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
