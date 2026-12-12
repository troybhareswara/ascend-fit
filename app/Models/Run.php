<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Storage;

class Run extends Model
{
    protected $fillable = [
        'user_id', 'title', 'activity_type', 'started_at', 'finished_at',
        'distance_km', 'duration_seconds', 'avg_pace_sec_per_km',
        'calories', 'elevation_gain_m', 'route_points', 'splits',
        'photo_path', 'notes',
    ];

    protected $appends = ['photo_url'];

    protected function casts(): array
    {
        return [
            'started_at' => 'datetime',
            'finished_at' => 'datetime',
            'distance_km' => 'float',
            'route_points' => 'array',
            'splits' => 'array',
        ];
    }

    public function getPhotoUrlAttribute(): ?string
    {
        return $this->photo_path ? Storage::url($this->photo_path) : null;
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
