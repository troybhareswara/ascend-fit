<?php

namespace App\Services;

use App\Models\User;
use App\Models\UserProfile;
use App\Models\WorkoutSet;
use Carbon\Carbon;

class AnalyticsService
{
    public const MUSCLE_LABELS = [
        'chest' => 'Chest',
        'upper_back' => 'Upper Back',
        'lats' => 'Lats',
        'front_delts' => 'Front Delts',
        'side_delts' => 'Side Delts',
        'rear_delts' => 'Rear Delts',
        'biceps' => 'Biceps',
        'triceps' => 'Triceps',
        'forearms' => 'Forearms',
        'abs' => 'Abs / Core',
        'lower_back' => 'Lower Back',
        'quads' => 'Quads',
        'hamstrings' => 'Hamstrings',
        'glutes' => 'Glutes',
        'calves' => 'Calves',
    ];

    /**
     * Compute per-muscle sets (Primary 1.0x, Secondary 0.5x), volume kg, % target or % share, and recovery hours.
     */
    public function getMuscleMap(User $user, string $range = 'week'): array
    {
        $now = Carbon::now();
        $start = match ($range) {
            'week' => $now->copy()->startOfWeek(),
            'month' => $now->copy()->startOfMonth(),
            'year' => $now->copy()->startOfYear(),
            default => null,
        };

        $query = WorkoutSet::query()
            ->with(['exercise', 'workout'])
            ->where('completed', true)
            ->where('set_type', '!=', 'warmup')
            ->whereHas('workout', function ($q) use ($user, $start) {
                $q->where('user_id', $user->id)->whereNotNull('finished_at');
                if ($start) {
                    $q->where('started_at', '>=', $start);
                }
            });

        $sets = $query->get();
        $targets = array_merge(
            UserProfile::defaultMuscleTargets(),
            $user->profile?->muscle_volume_targets ?? []
        );

        $stats = [];
        foreach (self::MUSCLE_LABELS as $key => $label) {
            $stats[$key] = [
                'key' => $key,
                'label' => $label,
                'sets' => 0.0,
                'target_sets' => (float) ($targets[$key] ?? 10),
                'volume_kg' => 0.0,
                'last_trained_at' => null,
                'exercises' => [],
            ];
        }

        $totalEffectiveSets = 0.0;
        foreach ($sets as $set) {
            $ex = $set->exercise;
            if (! $ex) {
                continue;
            }
            $vol = (float) $set->weight_kg * (int) $set->reps;
            $trainedAt = $set->workout?->started_at;

            $apply = function (string $mKey, float $credit) use (&$stats, &$totalEffectiveSets, $vol, $trainedAt, $ex) {
                if (! isset($stats[$mKey])) {
                    return;
                }
                $stats[$mKey]['sets'] += $credit;
                $stats[$mKey]['volume_kg'] += $vol * $credit;
                $totalEffectiveSets += $credit;
                if ($trainedAt && (! $stats[$mKey]['last_trained_at'] || $trainedAt->gt($stats[$mKey]['last_trained_at']))) {
                    $stats[$mKey]['last_trained_at'] = $trainedAt;
                }
                if (! in_array($ex->name, $stats[$mKey]['exercises'], true)) {
                    $stats[$mKey]['exercises'][] = $ex->name;
                }
            };

            $apply($ex->primary_muscle, 1.0);
            foreach (($ex->secondary_muscles ?? []) as $sec) {
                $apply($sec, 0.5);
            }
        }

        $result = [];
        foreach ($stats as $key => $m) {
            if ($range === 'week') {
                $pct = $m['target_sets'] > 0 ? min(100, (int) round(($m['sets'] / $m['target_sets']) * 100)) : 0;
            } else {
                $pct = $totalEffectiveSets > 0 ? (int) round(($m['sets'] / $totalEffectiveSets) * 100) : 0;
            }

            $hoursAgo = $m['last_trained_at'] ? (int) $m['last_trained_at']->diffInHours($now) : null;
            $recovery = $hoursAgo === null
                ? 'Ready to train'
                : ($hoursAgo >= 48 ? 'Recovered · Ready' : sprintf('Recovery ~%dh left', max(4, 48 - $hoursAgo)));

            $result[$key] = [
                'key' => $key,
                'label' => $m['label'],
                'sets' => round($m['sets'], 1),
                'target_sets' => $m['target_sets'],
                'percentage' => $pct,
                'volume_kg' => round($m['volume_kg'], 0),
                'recovery' => $recovery,
                'exercises' => array_slice($m['exercises'], 0, 5),
            ];
        }

        return [
            'range' => $range,
            'mode' => $range === 'week' ? 'target' : 'distribution',
            'muscles' => $result,
        ];
    }

    /**
     * Build multi-range Workout Calendar (Week, Month, Year 365-day heatmap, All-Time stats).
     */
    public function getCalendarData(User $user, ?string $monthStr = null): array
    {
        $now = Carbon::now();
        $monthDate = $monthStr ? Carbon::parse($monthStr.'-01') : $now->copy()->startOfMonth();

        $allWorkouts = $user->workouts()
            ->withCount('photos')
            ->whereNotNull('finished_at')
            ->get();

        $allStrava = $user->stravaActivities()->get();
        $allRuns = $user->runs()->get();
        $allMeals = $user->mealLogs()->selectRaw('logged_date, SUM(calories) as total_kcal, SUM(protein_g) as total_protein')
            ->groupBy('logged_date')
            ->get()
            ->keyBy(fn ($m) => Carbon::parse($m->logged_date)->toDateString());

        // Index by date string
        $daysMap = [];
        foreach ($allWorkouts as $w) {
            $d = $w->started_at->toDateString();
            $daysMap[$d]['workouts'][] = [
                'id' => $w->id,
                'name' => $w->name,
                'duration_min' => (int) round($w->duration_seconds / 60),
                'volume_kg' => (float) $w->total_volume_kg,
                'pr_count' => (int) $w->pr_count,
                'photos_count' => (int) $w->photos_count,
            ];
        }
        foreach ($allStrava as $sa) {
            $d = $sa->started_at->toDateString();
            $daysMap[$d]['strava'][] = [
                'name' => $sa->name,
                'sport_type' => $sa->sport_type,
                'distance_km' => (float) $sa->distance_km,
                'calories' => (int) $sa->calories,
            ];
        }
        foreach ($allRuns as $run) {
            $d = $run->started_at->toDateString();
            $daysMap[$d]['strava'][] = [
                'name' => sprintf('%s (%.2f km)', $run->title, $run->distance_km),
                'sport_type' => ucfirst($run->activity_type),
                'distance_km' => (float) $run->distance_km,
                'calories' => (int) $run->calories,
            ];
        }

        // Current Week (Mon-Sun)
        $weekStart = $now->copy()->startOfWeek();
        $weekDays = [];
        for ($i = 0; $i < 7; $i++) {
            $day = $weekStart->copy()->addDays($i);
            $key = $day->toDateString();
            $entry = $daysMap[$key] ?? [];
            $meal = $allMeals->get($key);
            $weekDays[] = [
                'date' => $key,
                'dow' => strtoupper(substr($day->format('D'), 0, 1)),
                'day_num' => (int) $day->format('j'),
                'is_today' => $day->isToday(),
                'has_gym' => ! empty($entry['workouts']),
                'has_strava' => ! empty($entry['strava']),
                'workouts' => $entry['workouts'] ?? [],
                'strava' => $entry['strava'] ?? [],
                'calories' => (int) ($meal->total_kcal ?? 0),
                'protein_g' => round((float) ($meal->total_protein ?? 0), 1),
            ];
        }

        // Month Grid
        $monthDays = [];
        $daysInMonth = $monthDate->daysInMonth;
        $leadingBlanks = $monthDate->dayOfWeekIso - 1; // Mon=1 => 0 blanks
        for ($b = 0; $b < $leadingBlanks; $b++) {
            $monthDays[] = null;
        }
        for ($d = 1; $d <= $daysInMonth; $d++) {
            $day = $monthDate->copy()->day($d);
            $key = $day->toDateString();
            $entry = $daysMap[$key] ?? [];
            $meal = $allMeals->get($key);
            $photoCount = collect($entry['workouts'] ?? [])->sum('photos_count');

            $monthDays[] = [
                'date' => $key,
                'day_num' => $d,
                'is_today' => $day->isToday(),
                'has_gym' => ! empty($entry['workouts']),
                'has_strava' => ! empty($entry['strava']),
                'photos_count' => $photoCount,
                'workouts' => $entry['workouts'] ?? [],
                'strava' => $entry['strava'] ?? [],
                'calories' => (int) ($meal->total_kcal ?? 0),
                'protein_g' => round((float) ($meal->total_protein ?? 0), 1),
            ];
        }

        // Year 365-day heatmap (last 28 weeks = 196 days compact on mobile + full year count)
        $heatmap = [];
        $heatStart = $now->copy()->subDays(181)->startOfWeek();
        $cursor = $heatStart->copy();
        while ($cursor->lte($now)) {
            $key = $cursor->toDateString();
            $entry = $daysMap[$key] ?? [];
            $vol = collect($entry['workouts'] ?? [])->sum('volume_kg');
            $level = 0;
            if ($vol > 15000) {
                $level = 4;
            } elseif ($vol > 9000) {
                $level = 3;
            } elseif ($vol > 3000) {
                $level = 2;
            } elseif (! empty($entry['workouts']) || ! empty($entry['strava'])) {
                $level = 1;
            }

            $heatmap[] = [
                'date' => $key,
                'level' => $level,
                'volume_kg' => (float) $vol,
            ];
            $cursor->addDay();
        }

        // All-Time Stats & Streak
        $activeDates = collect(array_keys($daysMap))->sort()->values();
        [$currentStreak, $longestStreak] = $this->calculateStreaks($activeDates->all());
        $totalTonnage = round($allWorkouts->sum('total_volume_kg') / 1000, 1);
        $totalWorkouts = $allWorkouts->count();
        $weeksTracked = max(1, (int) ceil(($allWorkouts->min('started_at')?->diffInDays($now) ?? 7) / 7));

        return [
            'month_label' => $monthDate->format('F Y'),
            'month_param' => $monthDate->format('Y-m'),
            'week' => $weekDays,
            'month_days' => $monthDays,
            'heatmap' => $heatmap,
            'all_time' => [
                'total_workouts' => $totalWorkouts,
                'total_tonnage' => $totalTonnage,
                'current_streak' => $currentStreak,
                'longest_streak' => $longestStreak,
                'avg_per_week' => round($totalWorkouts / $weeksTracked, 1),
                'total_prs' => (int) $allWorkouts->sum('pr_count'),
            ],
        ];
    }

    /**
     * Compact ~200-token live snapshot for Ask Ascend (minimizes token spend!).
     */
    public function getCompactAiContext(User $user): array
    {
        $today = Carbon::today()->toDateString();
        $profile = $user->profile;

        $meals = $user->mealLogs()->whereDate('logged_date', $today)->get();
        $eatenKcal = (int) $meals->sum('calories');
        $eatenProtein = (int) round($meals->sum('protein_g'));
        $targetKcal = (int) ($profile?->target_calories ?? 2100);
        $targetProtein = (int) ($profile?->target_protein_g ?? 175);

        $muscleData = $this->getMuscleMap($user, 'week')['muscles'];
        $lowestMuscle = collect($muscleData)->sortBy('percentage')->first();

        return [
            'goal' => strtoupper($profile?->goal_mode ?? 'cut'),
            'weight_kg' => $profile?->current_weight_kg,
            'target_weight_kg' => $profile?->target_weight_kg,
            'kcal_left' => $targetKcal - $eatenKcal,
            'protein_left_g' => max(0, $targetProtein - $eatenProtein),
            'lowest_muscle' => $lowestMuscle ? "{$lowestMuscle['label']} {$lowestMuscle['percentage']}%" : 'Chest 0%',
            'recent_workouts' => $user->workouts()->whereNotNull('finished_at')->take(3)->pluck('name')->all(),
        ];
    }

    private function calculateStreaks(array $sortedDates): array
    {
        if (empty($sortedDates)) {
            return [0, 0];
        }

        $longest = 1;
        $run = 1;
        for ($i = 1; $i < count($sortedDates); $i++) {
            $prev = Carbon::parse($sortedDates[$i - 1]);
            $curr = Carbon::parse($sortedDates[$i]);
            $diff = $prev->diffInDays($curr);
            if ($diff === 1) {
                $run++;
                $longest = max($longest, $run);
            } elseif ($diff > 1) {
                $run = 1;
            }
        }

        $last = Carbon::parse(end($sortedDates));
        $current = $last->diffInDays(Carbon::today()) <= 1 ? $run : 0;

        return [$current, $longest];
    }
}
