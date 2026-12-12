<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Storage;

class WorkoutPhoto extends Model
{
    protected $fillable = ['workout_id', 'user_id', 'path', 'caption', 'is_private'];

    protected $appends = ['url'];

    protected function casts(): array
    {
        return ['is_private' => 'boolean'];
    }

    public function getUrlAttribute(): string
    {
        return Storage::url($this->path);
    }

    public function workout(): BelongsTo
    {
        return $this->belongsTo(Workout::class);
    }
}
