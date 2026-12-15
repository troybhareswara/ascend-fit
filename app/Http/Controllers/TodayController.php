<?php

namespace App\Http\Controllers;

use App\Models\HydrationLog;
use App\Models\WeightLog;
use App\Services\AnalyticsService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class TodayController extends Controller
{
    public function index(Request $request, AnalyticsService $analytics): Response
    {
        $user = $request->user();
        $today = Carbon::today()->toDateString();

        $meals = $user->mealLogs()->whereDate('logged_date', $today)->get();
        $waterMl = (int) $user->hydrationLogs()->whereDate('logged_date', $today)->sum('amount_ml');

        $stravaTodayKcal = (int) $user->stravaActivities()
            ->whereDate('started_at', $today)
            ->sum('calories')
            + (int) $user->runs()->whereDate('started_at', $today)->sum('calories');

        $calendar = $analytics->getCalendarData($user, null, null, false);
        $muscles = $analytics->getMuscleMap($user, 'week')['muscles'];
        $lowestMuscle = collect($muscles)->sortBy('percentage')->first();

        $userRoutines = $user->routines()->withCount('exercises')->get();
        $routineIds = $userRoutines->pluck('id')->all();
        $scheduleMap = $user->profile
            ? $user->profile->weeklyScheduleMap($routineIds)
            : [1 => null, 2 => null, 3 => null, 4 => null, 5 => null, 6 => null, 7 => null];

        $todayIso = Carbon::today()->dayOfWeekIso;
        $todayAssignment = $scheduleMap[$todayIso] ?? null;
        $isScheduledToday = $todayAssignment !== null;

        if (is_int($todayAssignment)) {
            $nextRoutine = $userRoutines->firstWhere('id', $todayAssignment) ?? $userRoutines->first();
        } elseif ($todayAssignment === 'quick') {
            $nextRoutine = null;
        } else {
            $nextRoutine = $userRoutines->first();
        }

        $activeWorkout = $user->workouts()->whereNull('finished_at')->first();

        $recentWeightsDesc = $user->weightLogs()
            ->reorder('logged_date', 'desc')
            ->orderByDesc('id')
            ->take(14)
            ->get();
        $latestWeight = $recentWeightsDesc->first();
        $todayWeight = $recentWeightsDesc->first(
            fn ($w) => Carbon::parse($w->logged_date)->toDateString() === $today
        );
        $startingWeight = $user->profile?->starting_weight_kg ?? $user->profile?->current_weight_kg;
        $profileWeight = $startingWeight !== null ? (float) $startingWeight : null;
        $currentWeight = $latestWeight ? (float) $latestWeight->weight_kg : $profileWeight;

        // 7-day delta: compare latest daily log against earliest log within last 7 days (or profile baseline)
        $cutoff7d = Carbon::today()->subDays(7)->toDateString();
        $window7d = $recentWeightsDesc->filter(
            fn ($w) => Carbon::parse($w->logged_date)->toDateString() >= $cutoff7d
        );
        $baseline7d = $window7d->count() >= 2
            ? (float) $window7d->last()->weight_kg
            : $profileWeight;
        $weightDelta7d = ($currentWeight !== null && $baseline7d !== null)
            ? round($currentWeight - $baseline7d, 1)
            : 0.0;
        $weightDeltaStart = ($currentWeight !== null && $profileWeight !== null)
            ? round($currentWeight - $profileWeight, 1)
            : 0.0;

        $proteinLeft = max(0, (int) ($user->profile?->target_protein_g ?? 175) - (int) round($meals->sum('protein_g')));
        $insightLine = $lowestMuscle
            ? "{$proteinLeft}g protein left today · {$lowestMuscle['label']} at {$lowestMuscle['percentage']}% weekly target"
            : "{$proteinLeft}g protein left today · Ready to train";

        $gymDays = $user->profile?->preferredGymDays() ?? [1, 2, 4, 5];

        return Inertia::render('Today/Index', [
            'todayDate' => $today,
            'todayDateLabel' => Carbon::today()->format('D, M j'),
            'isScheduledToday' => $isScheduledToday,
            'gymDays' => $gymDays,
            'fuel' => [
                'calories' => (int) $meals->sum('calories'),
                'protein_g' => round((float) $meals->sum('protein_g'), 1),
                'carbs_g' => round((float) $meals->sum('carbs_g'), 1),
                'fat_g' => round((float) $meals->sum('fat_g'), 1),
                'water_ml' => $waterMl,
                'strava_active_kcal' => $stravaTodayKcal,
            ],
            'nextRoutine' => $nextRoutine,
            'activeWorkout' => $activeWorkout,
            'weekStrip' => $calendar['week'],
            'weeklyMuscles' => $muscles,
            'streak' => $calendar['all_time']['current_streak'],
            'sessionsThisWeek' => collect($calendar['week'])->where('has_gym', true)->count(),
            'weight' => [
                'current' => $currentWeight,
                'profile_baseline' => $profileWeight,
                'today_logged' => $todayWeight !== null,
                'today_weight' => $todayWeight ? (float) $todayWeight->weight_kg : null,
                'latest_date' => $latestWeight ? Carbon::parse($latestWeight->logged_date)->toDateString() : null,
                'delta_7d' => $weightDelta7d,
                'delta_start' => $weightDeltaStart,
                'logs_count' => $user->weightLogs()->count(),
            ],
            'insightLine' => $insightLine,
        ]);
    }

    public function quickHydration(Request $request): RedirectResponse|JsonResponse
    {
        $data = $request->validate(['amount_ml' => ['required', 'integer', 'min:50', 'max:2000']]);
        $today = Carbon::today()->toDateString();

        HydrationLog::create([
            'user_id' => $request->user()->id,
            'logged_date' => $today,
            'amount_ml' => $data['amount_ml'],
        ]);

        if ($request->wantsJson()) {
            $total = (int) $request->user()->hydrationLogs()
                ->whereDate('logged_date', $today)
                ->sum('amount_ml');

            return response()->json(['water_ml' => $total]);
        }

        return back();
    }

    public function quickWeight(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'weight_kg' => ['required', 'numeric', 'min:30', 'max:250'],
            'logged_date' => ['nullable', 'date', 'before_or_equal:today'],
        ]);
        $user = $request->user();
        $date = ! empty($data['logged_date'])
            ? Carbon::parse($data['logged_date'])->toDateString()
            : Carbon::today()->toDateString();
        $roundedKg = round((float) $data['weight_kg'], 1);

        // Match via whereDate so SQLite 'YYYY-MM-DD' vs 'YYYY-MM-DD 00:00:00' never creates same-day duplicates
        $existing = $user->weightLogs()->whereDate('logged_date', $date)->first();
        if ($existing) {
            $existing->update(['weight_kg' => $roundedKg]);
        } else {
            WeightLog::create([
                'user_id' => $user->id,
                'logged_date' => $date,
                'weight_kg' => $roundedKg,
            ]);
        }

        // Keep profile.current_weight_kg synced to latest daily log, NEVER modifying starting_weight_kg
        $latestKg = $user->weightLogs()
            ->reorder('logged_date', 'desc')
            ->orderByDesc('id')
            ->value('weight_kg');
        if ($latestKg !== null) {
            $user->profile()->update(['current_weight_kg' => (float) $latestKg]);
        }

        AnalyticsService::forgetAiContextCache($user->id);

        $dateLabel = $date === Carbon::today()->toDateString()
            ? 'today'
            : Carbon::parse($date)->format('M j');

        return back()->with('success', "Daily weight logged for {$dateLabel}: {$roundedKg} kg.");
    }

    public function deleteWeight(Request $request, WeightLog $weightLog): RedirectResponse
    {
        abort_unless($weightLog->user_id === $request->user()->id, 403);
        $user = $request->user();
        $weightLog->delete();

        $latestKg = $user->weightLogs()
            ->reorder('logged_date', 'desc')
            ->orderByDesc('id')
            ->value('weight_kg');
        $profile = $user->profile()->first();
        if ($profile) {
            $fallback = $profile->starting_weight_kg ?? $profile->current_weight_kg;
            $profile->update([
                'current_weight_kg' => $latestKg !== null ? (float) $latestKg : $fallback,
            ]);
        }

        AnalyticsService::forgetAiContextCache($user->id);

        return back()->with('success', 'Weight log entry deleted.');
    }
}
