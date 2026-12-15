<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

class User extends Authenticatable
{
    use HasFactory, Notifiable;

    protected $fillable = [
        'name',
        'email',
        'password',
        'google_id',
        'avatar',
        'onboarding_completed_at',
        'suspended_at',
        'suspended_reason',
        'last_active_at',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'onboarding_completed_at' => 'datetime',
            'suspended_at' => 'datetime',
            'last_active_at' => 'datetime',
            'password' => 'hashed',
        ];
    }

    public function isAdmin(): bool
    {
        $admins = config('ascend.admin_emails', []);

        return in_array(strtolower(trim((string) $this->email)), $admins, true);
    }

    public function isSuspended(): bool
    {
        return ! is_null($this->suspended_at);
    }

    public function profile(): HasOne
    {
        return $this->hasOne(UserProfile::class);
    }

    public function integration(): HasOne
    {
        return $this->hasOne(UserIntegration::class);
    }

    public function routines(): HasMany
    {
        return $this->hasMany(Routine::class)->orderBy('sort_order');
    }

    public function workouts(): HasMany
    {
        return $this->hasMany(Workout::class)->latest('started_at');
    }

    public function workoutPhotos(): HasMany
    {
        return $this->hasMany(WorkoutPhoto::class)->latest();
    }

    public function mealLogs(): HasMany
    {
        return $this->hasMany(MealLog::class);
    }

    public function savedMeals(): HasMany
    {
        return $this->hasMany(SavedMeal::class)->latest();
    }

    public function hydrationLogs(): HasMany
    {
        return $this->hasMany(HydrationLog::class);
    }

    public function weightLogs(): HasMany
    {
        return $this->hasMany(WeightLog::class)->orderBy('logged_date');
    }

    public function strengthGoals(): HasMany
    {
        return $this->hasMany(StrengthGoal::class);
    }

    public function stravaActivities(): HasMany
    {
        return $this->hasMany(StravaActivity::class)->latest('started_at');
    }

    public function runs(): HasMany
    {
        return $this->hasMany(Run::class)->latest('started_at');
    }

    public function aiUsageLogs(): HasMany
    {
        return $this->hasMany(AiUsageLog::class)->latest('created_at');
    }
}
