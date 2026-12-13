<?php

namespace App\Http\Controllers;

use App\Models\HydrationLog;
use App\Models\WeightLog;
use App\Services\AnalyticsService;
use Carbon\Carbon;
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

        $recentWeights = $user->weightLogs()->latest('logged_date')->take(7)->get();
        $latestWeight = $recentWeights->first();
        $avg7d = $recentWeights->isNotEmpty() ? round($recentWeights->avg('weight_kg'), 1) : $user->profile?->current_weight_kg;
        $weightDelta = ($latestWeight && $avg7d) ? round($latestWeight->weight_kg - $avg7d, 1) : 0;

        $proteinLeft = max(0, (int) ($user->profile?->target_protein_g ?? 175) - (int) round($meals->sum('protein_g')));
        $insightLine = $lowestMuscle
            ? "{$proteinLeft}g protein left today · {$lowestMuscle['label']} at {$lowestMuscle['percentage']}% weekly target"
            : "{$proteinLeft}g protein left today · Ready to train";

        $gymDays = $user->profile?->preferredGymDays() ?? [1, 2, 4, 5];

        return Inertia::render('Today/Index', [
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
            'streak' => $calendar['all_time']['current_streak'],
            'sessionsThisWeek' => collect($calendar['week'])->where('has_gym', true)->count(),
            'weight' => [
                'current' => $latestWeight?->weight_kg ?? $user->profile?->current_weight_kg,
                'delta_7d' => $weightDelta,
            ],
            'insightLine' => $insightLine,
        ]);
    }

    public function quickHydration(Request $request): RedirectResponse
    {
        $data = $request->validate(['amount_ml' => ['required', 'integer', 'min:50', 'max:2000']]);
        HydrationLog::create([
            'user_id' => $request->user()->id,
            'logged_date' => Carbon::today()->toDateString(),
            'amount_ml' => $data['amount_ml'],
        ]);

        return back();
    }

    public function quickWeight(Request $request): RedirectResponse
    {
        $data = $request->validate(['weight_kg' => ['required', 'numeric', 'min:30', 'max:250']]);
        $user = $request->user();

        WeightLog::updateOrCreate(
            ['user_id' => $user->id, 'logged_date' => Carbon::today()->toDateString()],
            ['weight_kg' => $data['weight_kg']]
        );

        $user->profile?->update(['current_weight_kg' => $data['weight_kg']]);
        AnalyticsService::forgetAiContextCache($user->id);

        return back()->with('success', "Body weight logged at {$data['weight_kg']} kg.");
    }
}
