<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\Exercise;
use App\Models\HydrationLog;
use App\Models\MealLog;
use App\Models\Run;
use App\Models\SavedMeal;
use App\Models\StrengthGoal;
use App\Models\User;
use App\Models\UserIntegration;
use App\Models\UserProfile;
use App\Models\WeightLog;
use App\Models\Workout;
use App\Models\WorkoutSet;
use App\Services\NutritionCalculator;
use Carbon\Carbon;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;
use Laravel\Socialite\Facades\Socialite;

class AuthController extends Controller
{
    public function home(): RedirectResponse
    {
        return Auth::check()
            ? redirect()->route('today')
            : redirect()->route('login');
    }

    public function showLogin(): Response
    {
        return Inertia::render('Auth/SignIn');
    }

    public function redirectToGoogle(): RedirectResponse
    {
        if (! config('services.google.client_id')) {
            return back()->with('error', 'Google sign-in is not configured yet. Please sign in with Email.');
        }

        return Socialite::driver('google')
            ->redirectUrl(url('/auth/google/callback'))
            ->redirect();
    }

    public function handleGoogleCallback(): RedirectResponse
    {
        try {
            $googleUser = Socialite::driver('google')
                ->redirectUrl(url('/auth/google/callback'))
                ->user();
        } catch (\Throwable $e) {
            return redirect()->route('login')->with('error', 'Google sign-in was cancelled or failed. Please try again.');
        }

        if (! $this->isEmailAllowed($googleUser->getEmail())) {
            return redirect()->route('login')->with('error', 'This email is not on the invite list for Ascend.');
        }

        $user = User::where('google_id', $googleUser->getId())
            ->orWhere('email', $googleUser->getEmail())
            ->first();

        if (! $user) {
            $user = User::create([
                'name' => $googleUser->getName() ?: 'Athlete',
                'email' => $googleUser->getEmail(),
                'google_id' => $googleUser->getId(),
                'avatar' => $googleUser->getAvatar(),
                'password' => Hash::make(Str::random(32)),
                'email_verified_at' => now(),
            ]);
        } else {
            $user->update([
                'google_id' => $googleUser->getId(),
                'avatar' => $googleUser->getAvatar() ?: $user->avatar,
            ]);
        }

        if ($user && $user->isSuspended() && ! $user->isAdmin()) {
            $reason = $user->suspended_reason ? " Reason: {$user->suspended_reason}" : '';

            return redirect()->route('login')->with('error', "Your Ascend account has been suspended.{$reason}");
        }

        UserIntegration::firstOrCreate(['user_id' => $user->id]);
        $user->forceFill(['last_active_at' => now()])->save();
        Auth::login($user, remember: true);

        return is_null($user->onboarding_completed_at)
            ? redirect()->route('onboarding.show')
            : redirect()->route('today');
    }

    public function loginEmail(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string', 'min:6'],
            'name' => ['nullable', 'string', 'max:80'],
            'mode' => ['nullable', 'in:login,register'],
        ]);

        if (! $this->isEmailAllowed($data['email'])) {
            return back()->withErrors(['email' => 'This email is not on the invite list for Ascend.']);
        }

        if (($data['mode'] ?? 'login') === 'register') {
            $request->validate(['email' => ['unique:users,email']]);
            $user = User::create([
                'name' => $data['name'] ?: Str::before($data['email'], '@'),
                'email' => $data['email'],
                'password' => Hash::make($data['password']),
            ]);
            UserIntegration::firstOrCreate(['user_id' => $user->id]);
            Auth::login($user, remember: true);

            return redirect()->route('onboarding.show');
        }

        if (Auth::attempt(['email' => $data['email'], 'password' => $data['password']], true)) {
            $user = $request->user();
            if ($user && $user->isSuspended() && ! $user->isAdmin()) {
                $reason = $user->suspended_reason ? " Reason: {$user->suspended_reason}" : '';
                Auth::logout();
                $request->session()->invalidate();
                $request->session()->regenerateToken();

                return back()->withErrors(['email' => "Your Ascend account has been suspended.{$reason}"]);
            }

            $request->session()->regenerate();
            $user?->forceFill(['last_active_at' => now()])->save();

            return is_null($user->onboarding_completed_at)
                ? redirect()->route('onboarding.show')
                : redirect()->route('today');
        }

        return back()->withErrors(['email' => 'Invalid email or password.']);
    }

    /**
     * Quick local demo user with pre-populated realistic data so the UI can be experienced immediately.
     */
    public function demoLogin(NutritionCalculator $calc): RedirectResponse
    {
        abort_unless(app()->environment('local'), 403);

        $user = User::firstOrCreate(
            ['email' => 'troy@bhareswara.site'],
            [
                'name' => 'Troy',
                'password' => Hash::make('ascend-demo-pass'),
                'onboarding_completed_at' => now(),
            ]
        );

        if (! $user->profile) {
            $plan = $calc->calculate([
                'sex' => 'male',
                'age' => 24,
                'height_cm' => 176,
                'current_weight_kg' => 78.1,
                'activity_level' => 'moderate',
                'goal_mode' => 'cut',
                'weekly_rate_kg' => -0.5,
            ]);

            UserProfile::create([
                'user_id' => $user->id,
                'sex' => 'male',
                'age' => 24,
                'height_cm' => 176,
                'current_weight_kg' => 78.1,
                'target_weight_kg' => 74.0,
                'body_fat_pct' => 16.5,
                'activity_level' => 'moderate',
                'weekly_gym_days' => 5,
                'goal_mode' => 'cut',
                'muscle_volume_targets' => UserProfile::defaultMuscleTargets(),
                ...$plan,
            ]);

            UserIntegration::firstOrCreate(['user_id' => $user->id]);
            $calc->seedDefaultRoutinesForUser($user);
            $this->seedDemoHistory($user);
        }

        Auth::login($user, remember: true);

        return redirect()->route('today');
    }

    public function logout(Request $request): RedirectResponse
    {
        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect()->route('login');
    }

    private function isEmailAllowed(?string $email): bool
    {
        $allowed = config('ascend.allowed_emails', []);
        if (empty($allowed) || ! $email) {
            return true;
        }

        return in_array(strtolower(trim($email)), $allowed, true);
    }

    private function seedDemoHistory(User $user): void
    {
        $exercises = Exercise::whereNull('user_id')->pluck('id', 'name');
        $now = Carbon::now();

        // Seed 4 recent workouts across the current week
        $sessions = [
            ['Push Day A', 5, 54, [
                ['Incline Barbell Press', [[40, 12, 'warmup', false], [80, 8, 'working', false], [82.5, 8, 'working', true], [82.5, 7, 'working', false]]],
                ['Incline Dumbbell Press', [[30, 10, 'working', false], [32.5, 9, 'working', false], [32.5, 8, 'working', false]]],
                ['DB Lateral Raise', [[12, 15, 'working', false], [12.5, 14, 'working', false], [12.5, 13, 'working', false], [10, 16, 'failure', false]]],
                ['Tricep Rope Pushdown', [[25, 12, 'working', false], [27.5, 11, 'working', false], [27.5, 10, 'working', false]]],
            ]],
            ['Pull Day B', 3, 52, [
                ['Pull-Up', [[78, 10, 'working', false], [88, 8, 'working', true], [88, 7, 'working', false], [78, 9, 'working', false]]],
                ['Barbell Row', [[75, 10, 'working', false], [80, 8, 'working', false], [80, 8, 'working', false], [80, 8, 'working', false]]],
                ['Face Pull', [[20, 15, 'working', false], [22.5, 15, 'working', false], [22.5, 14, 'working', false]]],
                ['Incline DB Curl', [[14, 12, 'working', false], [14, 11, 'working', false], [14, 10, 'working', false]]],
            ]],
            ['Legs & Core', 1, 58, [
                ['Barbell Back Squat', [[60, 8, 'warmup', false], [115, 6, 'working', false], [122.5, 6, 'working', true], [122.5, 5, 'working', false], [115, 6, 'working', false]]],
                ['Romanian Deadlift (RDL)', [[90, 10, 'working', false], [95, 8, 'working', false], [95, 8, 'working', false]]],
                ['Hanging Leg Raise', [[0, 15, 'working', false], [0, 14, 'working', false], [0, 12, 'working', false]]],
            ]],
        ];

        foreach ($sessions as [$name, $daysAgo, $mins, $exList]) {
            $start = $now->copy()->subDays($daysAgo)->setTime(17, 30);
            $totalVol = 0;
            $prs = 0;
            $workout = Workout::create([
                'user_id' => $user->id,
                'name' => $name,
                'started_at' => $start,
                'finished_at' => $start->copy()->addMinutes($mins),
                'duration_seconds' => $mins * 60,
            ]);

            foreach ($exList as [$exName, $sets]) {
                $exId = $exercises[$exName] ?? null;
                if (! $exId) {
                    continue;
                }
                foreach ($sets as $idx => [$kg, $reps, $type, $isPr]) {
                    $est1rm = $kg > 0 ? round($kg * (1 + ($reps / 30)), 1) : 0;
                    if ($type !== 'warmup') {
                        $totalVol += $kg * $reps;
                    }
                    if ($isPr) {
                        $prs++;
                    }
                    WorkoutSet::create([
                        'workout_id' => $workout->id,
                        'exercise_id' => $exId,
                        'set_number' => $idx + 1,
                        'set_type' => $type,
                        'weight_kg' => $kg,
                        'reps' => $reps,
                        'estimated_1rm' => $est1rm,
                        'is_pr' => $isPr,
                        'completed' => true,
                    ]);
                }
            }
            $workout->update(['total_volume_kg' => $totalVol, 'pr_count' => $prs]);
        }

        // Seed today's meals with full nutrition details
        $today = Carbon::today()->toDateString();
        MealLog::create([
            'user_id' => $user->id,
            'logged_date' => $today,
            'meal_slot' => 'breakfast',
            'title' => 'Oats 60g + Whey + Banana',
            'source' => 'preset',
            'calories' => 490,
            'protein_g' => 38,
            'carbs_g' => 56,
            'fat_g' => 10,
            'nutrition_details' => [
                'fiber_g' => 8.2, 'sugar_g' => 14.0, 'saturated_fat_g' => 2.1, 'unsaturated_fat_g' => 6.8,
                'cholesterol_mg' => 45, 'sodium_mg' => 240, 'potassium_mg' => 620,
                'vitamin_a_pct' => 8, 'vitamin_c_pct' => 16, 'vitamin_d_pct' => 22, 'vitamin_b12_pct' => 40,
                'calcium_pct' => 24, 'iron_pct' => 22, 'magnesium_pct' => 32, 'zinc_pct' => 18,
            ],
        ]);

        MealLog::create([
            'user_id' => $user->id,
            'logged_date' => $today,
            'meal_slot' => 'lunch',
            'title' => 'Grilled Chicken Breast + White Rice + Broccoli',
            'source' => 'ai_photo',
            'calories' => 642,
            'protein_g' => 56,
            'carbs_g' => 64,
            'fat_g' => 14,
            'ai_confidence' => 94,
            'context_note' => 'half rice, grilled chicken breast, light sauce',
            'nutrition_details' => [
                'fiber_g' => 5.4, 'sugar_g' => 3.1, 'saturated_fat_g' => 3.2, 'unsaturated_fat_g' => 9.8,
                'cholesterol_mg' => 185, 'sodium_mg' => 520, 'potassium_mg' => 680,
                'vitamin_a_pct' => 22, 'vitamin_c_pct' => 64, 'vitamin_d_pct' => 8, 'vitamin_b12_pct' => 42,
                'calcium_pct' => 12, 'iron_pct' => 18, 'magnesium_pct' => 24, 'zinc_pct' => 28,
            ],
            'items' => [
                ['name' => 'Grilled Chicken Breast', 'grams' => 160, 'note' => 'High protein, low oil', 'calories' => 264, 'protein_g' => 49, 'carbs_g' => 0, 'fat_g' => 6],
                ['name' => 'Steamed White Rice', 'grams' => 140, 'note' => 'Half portion', 'calories' => 182, 'protein_g' => 3.5, 'carbs_g' => 40, 'fat_g' => 0.4],
                ['name' => 'Boiled Egg (1 large)', 'grams' => 55, 'note' => 'Whole egg', 'calories' => 78, 'protein_g' => 6.5, 'carbs_g' => 0.6, 'fat_g' => 5.3],
                ['name' => 'Sauteed Broccoli', 'grams' => 85, 'note' => 'Est. 1 tsp olive oil', 'calories' => 118, 'protein_g' => 3, 'carbs_g' => 9, 'fat_g' => 6],
            ],
        ]);

        SavedMeal::create([
            'user_id' => $user->id,
            'title' => 'Oats 60g + 1 Scoop Whey + Banana',
            'calories' => 490,
            'protein_g' => 38,
            'carbs_g' => 56,
            'fat_g' => 10,
            'nutrition_details' => ['fiber_g' => 8.2, 'sugar_g' => 14.0, 'sodium_mg' => 240, 'potassium_mg' => 620],
        ]);

        HydrationLog::create(['user_id' => $user->id, 'logged_date' => $today, 'amount_ml' => 1750]);

        // Seed 7-day weight trend
        $weights = [79.2, 79.0, 78.8, 78.9, 78.5, 78.3, 78.1];
        foreach ($weights as $idx => $w) {
            WeightLog::updateOrCreate(
                ['user_id' => $user->id, 'logged_date' => $now->copy()->subDays(6 - $idx)->toDateString()],
                ['weight_kg' => $w]
            );
        }

        // Seed Strength Milestones
        StrengthGoal::create(['user_id' => $user->id, 'exercise_name' => 'Incline Barbell Press', 'current_kg' => 85.0, 'target_kg' => 100.0]);
        StrengthGoal::create(['user_id' => $user->id, 'exercise_name' => 'Barbell Back Squat', 'current_kg' => 122.5, 'target_kg' => 140.0]);

        // Seed native GPS Run for demo preview
        Run::create([
            'user_id' => $user->id,
            'title' => 'Morning Tempo Run',
            'activity_type' => 'run',
            'distance_km' => 5.2,
            'duration_seconds' => 1620,
            'avg_pace_sec_per_km' => 312,
            'elevation_gain_m' => 24,
            'calories' => 410,
            'route_points' => [
                ['lat' => -6.2185, 'lng' => 106.8025],
                ['lat' => -6.2195, 'lng' => 106.8045],
                ['lat' => -6.2210, 'lng' => 106.8058],
                ['lat' => -6.2224, 'lng' => 106.8040],
                ['lat' => -6.2202, 'lng' => 106.8018],
                ['lat' => -6.2185, 'lng' => 106.8025],
            ],
            'splits' => [
                ['km' => 1, 'pace_sec' => 318],
                ['km' => 2, 'pace_sec' => 312],
                ['km' => 3, 'pace_sec' => 308],
                ['km' => 4, 'pace_sec' => 310],
                ['km' => 5, 'pace_sec' => 305],
            ],
            'started_at' => $now->copy()->subDays(2)->setTime(6, 30),
            'finished_at' => $now->copy()->subDays(2)->setTime(6, 57),
        ]);
    }
}
