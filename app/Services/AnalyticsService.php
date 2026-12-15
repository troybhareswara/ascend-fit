<?php

namespace App\Services;

use App\Models\User;
use App\Models\UserProfile;
use App\Models\WorkoutSet;
use Carbon\Carbon;
use Illuminate\Support\Facades\Cache;

class AnalyticsService
{
    /** @var array<string, array> */
    private array $muscleMapMemo = [];

    public static function userCacheVersion(int $userId): int
    {
        return (int) Cache::get("ascend:u_ver:{$userId}", 1);
    }

    public static function aiContextCacheKey(int $userId): string
    {
        $ver = self::userCacheVersion($userId);

        return "ascend:ai_ctx:{$userId}:v{$ver}";
    }

    public static function forgetAiContextCache(int $userId): void
    {
        $next = self::userCacheVersion($userId) + 1;
        Cache::put("ascend:u_ver:{$userId}", $next, now()->addDays(7));
    }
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
        $memoKey = "{$user->id}:{$range}";
        if (isset($this->muscleMapMemo[$memoKey])) {
            return $this->muscleMapMemo[$memoKey];
        }

        $ver = self::userCacheVersion($user->id);
        $cacheKey = "ascend:mm:{$user->id}:v{$ver}:{$range}:".Carbon::today()->toDateString();

        return $this->muscleMapMemo[$memoKey] = Cache::remember($cacheKey, 120, function () use ($user, $range) {
            return $this->computeMuscleMap($user, $range);
        });
    }

    private function computeMuscleMap(User $user, string $range): array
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
     * Build multi-range Workout Calendar (Week, Month, Full-Year 365-day heatmap per year, All-Time stats).
     */
    public function getCalendarData(User $user, ?string $monthStr = null, ?int $year = null, bool $includeFullYear = true): array
    {
        $now = Carbon::now();
        $monthParam = $monthStr ?: $now->format('Y-m');
        $selectedYear = $year ? max(2024, min(2035, $year)) : (int) $now->year;
        $ver = self::userCacheVersion($user->id);
        $flag = $includeFullYear ? 'full' : 'lite';
        $cacheKey = "ascend:cal:{$user->id}:v{$ver}:{$monthParam}:{$selectedYear}:{$flag}:".$now->toDateString();

        return Cache::remember($cacheKey, 120, function () use ($user, $monthStr, $year, $includeFullYear) {
            return $this->computeCalendarData($user, $monthStr, $year, $includeFullYear);
        });
    }

    private function computeCalendarData(User $user, ?string $monthStr = null, ?int $year = null, bool $includeFullYear = true): array
    {
        $now = Carbon::now();
        $monthDate = $monthStr ? Carbon::parse($monthStr.'-01') : $now->copy()->startOfMonth();
        $selectedYear = $year ? max(2024, min(2035, $year)) : (int) $now->year;
        $routineNamesById = $user->routines()->pluck('name', 'id')->all();
        $scheduleMap = $user->profile
            ? $user->profile->weeklyScheduleMap(array_keys($routineNamesById))
            : [1 => null, 2 => null, 3 => null, 4 => null, 5 => null, 6 => null, 7 => null];
        $gymDays = $user->profile?->preferredGymDays() ?? [1, 2, 4, 5];

        $resolveScheduledName = static function (int $isoDay) use ($scheduleMap, $routineNamesById): ?string {
            $val = $scheduleMap[$isoDay] ?? null;
            if ($val === 'quick') {
                return 'Quick Workout';
            }
            if (is_int($val)) {
                return $routineNamesById[$val] ?? 'Gym Session';
            }

            return null;
        };

        $allWorkouts = $user->workouts()
            ->select(['id', 'user_id', 'name', 'started_at', 'duration_seconds', 'total_volume_kg', 'pr_count'])
            ->withCount('photos')
            ->whereNotNull('finished_at')
            ->get();

        $allStrava = $user->stravaActivities()
            ->select(['id', 'user_id', 'name', 'sport_type', 'started_at', 'distance_km', 'calories'])
            ->get();
        $allRuns = $user->runs()
            ->select(['id', 'user_id', 'title', 'activity_type', 'started_at', 'distance_km', 'calories'])
            ->get();
        $allMealsQuery = $user->mealLogs()->selectRaw('logged_date, SUM(calories) as total_kcal, SUM(protein_g) as total_protein');
        if (! $includeFullYear) {
            $allMealsQuery->whereDate('logged_date', '>=', $now->copy()->startOfWeek()->toDateString());
        }
        $allMeals = $allMealsQuery
            ->groupBy('logged_date')
            ->get()
            ->keyBy(fn ($m) => Carbon::parse($m->logged_date)->toDateString());

        // Index by date string
        $daysMap = [];
        $dataYears = [];
        foreach ($allWorkouts as $w) {
            $d = $w->started_at->toDateString();
            $dataYears[(int) $w->started_at->year] = true;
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
            $dataYears[(int) $sa->started_at->year] = true;
            $daysMap[$d]['strava'][] = [
                'name' => $sa->name,
                'sport_type' => $sa->sport_type,
                'distance_km' => (float) $sa->distance_km,
                'calories' => (int) $sa->calories,
            ];
        }
        foreach ($allRuns as $run) {
            $d = $run->started_at->toDateString();
            $dataYears[(int) $run->started_at->year] = true;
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
                'is_scheduled_gym' => in_array($day->dayOfWeekIso, $gymDays, true),
                'scheduled_routine_name' => $resolveScheduledName($day->dayOfWeekIso),
                'has_gym' => ! empty($entry['workouts']),
                'has_strava' => ! empty($entry['strava']),
                'workouts' => $entry['workouts'] ?? [],
                'strava' => $entry['strava'] ?? [],
                'calories' => (int) ($meal->total_kcal ?? 0),
                'protein_g' => round((float) ($meal->total_protein ?? 0), 1),
            ];
        }

        // Fast path for Today screen: skip Month grid & 365-day full-year heatmap allocations
        if (! $includeFullYear) {
            $activeDates = collect(array_keys($daysMap))->sort()->values();
            [$currentStreak, $longestStreak] = $this->calculateStreaks($activeDates->all());

            return [
                'month_label' => $monthDate->format('F Y'),
                'month_param' => $monthDate->format('Y-m'),
                'gym_days' => $gymDays,
                'week' => $weekDays,
                'all_time' => [
                    'current_streak' => $currentStreak,
                    'longest_streak' => $longestStreak,
                ],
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
                'is_scheduled_gym' => in_array($day->dayOfWeekIso, $gymDays, true),
                'scheduled_routine_name' => $resolveScheduledName($day->dayOfWeekIso),
                'has_gym' => ! empty($entry['workouts']),
                'has_strava' => ! empty($entry['strava']),
                'photos_count' => $photoCount,
                'workouts' => $entry['workouts'] ?? [],
                'strava' => $entry['strava'] ?? [],
                'calories' => (int) ($meal->total_kcal ?? 0),
                'protein_g' => round((float) ($meal->total_protein ?? 0), 1),
            ];
        }

        // Full-Year GitHub-Style 365/366-Day Heatmap (Jan 1 – Dec 31 of $selectedYear)
        $jan1 = Carbon::create($selectedYear, 1, 1);
        $dec31 = Carbon::create($selectedYear, 12, 31);
        $gridStart = $jan1->copy()->startOfWeek(); // Monday of Week 1
        $gridEnd = $dec31->copy()->endOfWeek();     // Sunday of last week

        $heatmap = [];
        $heatmapWeeks = [];
        $monthMarkers = [];
        $seenMonths = [];

        $yearSessions = 0;
        $yearTonnageKg = 0.0;
        $yearActiveDays = 0;
        $yearPrs = 0;

        $cursor = $gridStart->copy();
        $weekCol = 0;
        while ($cursor->lte($gridEnd)) {
            $weekCells = [];
            for ($row = 0; $row < 7; $row++) {
                $inYear = (int) $cursor->year === $selectedYear;
                $key = $cursor->toDateString();

                if ($inYear && ! isset($seenMonths[$cursor->month])) {
                    $seenMonths[$cursor->month] = true;
                    $monthMarkers[] = [
                        'label' => $cursor->format('M'),
                        'col' => $weekCol,
                    ];
                }

                $entry = $inYear ? ($daysMap[$key] ?? []) : [];
                $workouts = $entry['workouts'] ?? [];
                $cardio = $entry['strava'] ?? [];
                $vol = (float) collect($workouts)->sum('volume_kg');
                $sessionsCount = count($workouts) + count($cardio);

                $level = 0;
                if ($inYear) {
                    if ($vol > 15000) {
                        $level = 4;
                    } elseif ($vol > 9000) {
                        $level = 3;
                    } elseif ($vol > 3000) {
                        $level = 2;
                    } elseif ($sessionsCount > 0) {
                        $level = 1;
                    }

                    if ($sessionsCount > 0) {
                        $yearActiveDays++;
                        $yearSessions += $sessionsCount;
                        $yearTonnageKg += $vol;
                        $yearPrs += (int) collect($workouts)->sum('pr_count');
                    }
                }

                $names = array_merge(
                    array_map(fn ($w) => $w['name'], $workouts),
                    array_map(fn ($c) => $c['name'], $cardio)
                );

                $cell = [
                    'date' => $key,
                    'label' => $cursor->format('D, M j, Y'),
                    'in_year' => $inYear,
                    'is_today' => $cursor->isToday(),
                    'is_scheduled_gym' => $inYear && in_array($cursor->dayOfWeekIso, $gymDays, true),
                    'level' => $level,
                    'volume_kg' => round($vol, 0),
                    'sessions_count' => $sessionsCount,
                    'summary' => ! empty($names) ? implode(' · ', $names) : null,
                ];

                $weekCells[] = $cell;
                if ($inYear) {
                    $heatmap[] = $cell;
                }
                $cursor->addDay();
            }
            $heatmapWeeks[] = $weekCells;
            $weekCol++;
        }

        // Group full-year cells cleanly into 12 calendar months (Jan–Dec) for zero-scroll mobile matrix
        $cellsByDate = collect($heatmap)->keyBy('date');
        $yearMonths = [];
        for ($m = 1; $m <= 12; $m++) {
            $firstOfMonth = Carbon::create($selectedYear, $m, 1);
            $monthCells = [];
            for ($d = 1; $d <= $firstOfMonth->daysInMonth; $d++) {
                $key = $firstOfMonth->copy()->day($d)->toDateString();
                if ($cellsByDate->has($key)) {
                    $monthCells[] = $cellsByDate->get($key);
                }
            }
            $yearMonths[] = [
                'month' => $m,
                'label' => strtoupper($firstOfMonth->format('M')),
                'leading_blanks' => $firstOfMonth->dayOfWeekIso - 1, // Mon=0 .. Sun=6
                'active_count' => collect($monthCells)->where('sessions_count', '>', 0)->count(),
                'days' => $monthCells,
            ];
        }

        // Available years for quick year switching (current year + next 2 years, e.g. 2026, 2027, 2028 + any active past year)
        $currentYear = (int) $now->year;
        $availableYears = array_unique(array_merge(
            array_keys($dataYears),
            [$currentYear, $currentYear + 1, $currentYear + 2, $selectedYear]
        ));
        sort($availableYears);

        // All-Time Stats & Streak
        $activeDates = collect(array_keys($daysMap))->sort()->values();
        [$currentStreak, $longestStreak] = $this->calculateStreaks($activeDates->all());
        $totalTonnage = round($allWorkouts->sum('total_volume_kg') / 1000, 1);
        $totalWorkouts = $allWorkouts->count();
        $weeksTracked = max(1, (int) ceil(($allWorkouts->min('started_at')?->diffInDays($now) ?? 7) / 7));

        return [
            'month_label' => $monthDate->format('F Y'),
            'month_param' => $monthDate->format('Y-m'),
            'gym_days' => $gymDays,
            'week' => $weekDays,
            'month_days' => $monthDays,
            'heatmap' => $heatmap,
            'year_heatmap' => [
                'year' => $selectedYear,
                'months' => $yearMonths,
                'weeks' => $heatmapWeeks,
                'month_markers' => $monthMarkers,
                'available_years' => array_values($availableYears),
                'total_sessions' => $yearSessions,
                'total_tonnage' => round($yearTonnageKg / 1000, 1),
                'active_days' => $yearActiveDays,
                'total_prs' => $yearPrs,
            ],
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

        $latestLoggedWeight = $user->weightLogs()
            ->reorder('logged_date', 'desc')
            ->value('weight_kg');

        return [
            'goal' => strtoupper($profile?->goal_mode ?? 'cut'),
            'weight_kg' => $latestLoggedWeight !== null ? (float) $latestLoggedWeight : $profile?->current_weight_kg,
            'target_weight_kg' => $profile?->target_weight_kg,
            'kcal_left' => $targetKcal - $eatenKcal,
            'protein_left_g' => max(0, $targetProtein - $eatenProtein),
            'lowest_muscle' => $lowestMuscle ? "{$lowestMuscle['label']} {$lowestMuscle['percentage']}%" : 'Chest 0%',
            'recent_workouts' => $user->workouts()->whereNotNull('finished_at')->take(3)->pluck('name')->all(),
        ];
    }

    /**
     * Last N days Calorie & Protein Adherence (MacroFactor-style) for Ascend Goals & Weekly Recap.
     */
    public function getNutritionAdherence(User $user, int $days = 7): array
    {
        $ver = self::userCacheVersion($user->id);
        $today = Carbon::today();
        $cacheKey = "ascend:nutr:{$user->id}:v{$ver}:{$days}:".$today->toDateString();

        return Cache::remember($cacheKey, 120, function () use ($user, $days, $today) {
            $start = $today->copy()->subDays($days - 1);
            $profile = $user->profile;
            $targetKcal = (int) ($profile?->target_calories ?? 2100);
            $targetProtein = (int) ($profile?->target_protein_g ?? 175);
            $goalMode = $profile?->goal_mode ?? 'cut';

            $rows = $user->mealLogs()
                ->selectRaw('logged_date, SUM(calories) as kcal, SUM(protein_g) as protein, SUM(carbs_g) as carbs, SUM(fat_g) as fat')
                ->whereDate('logged_date', '>=', $start->toDateString())
                ->whereDate('logged_date', '<=', $today->toDateString())
                ->groupBy('logged_date')
                ->get()
                ->keyBy(fn ($r) => Carbon::parse($r->logged_date)->toDateString());

            $series = [];
            $loggedDays = 0;
            $sumKcal = 0;
            $sumProtein = 0.0;
            $proteinHits = 0;
            $calorieHits = 0;

            for ($i = 0; $i < $days; $i++) {
                $d = $start->copy()->addDays($i);
                $key = $d->toDateString();
                $row = $rows->get($key);
                $kcal = (int) ($row->kcal ?? 0);
                $protein = round((float) ($row->protein ?? 0), 1);

                $hitProtein = $targetProtein > 0 && $protein >= ($targetProtein * 0.9);
                $hitCalories = false;
                if ($kcal > 0 && $targetKcal > 0) {
                    $hitCalories = match ($goalMode) {
                        'cut' => $kcal <= ($targetKcal * 1.06) && $kcal >= ($targetKcal * 0.72),
                        'bulk' => $kcal >= ($targetKcal * 0.92) && $kcal <= ($targetKcal * 1.18),
                        default => abs($kcal - $targetKcal) <= ($targetKcal * 0.12),
                    };
                }

                if ($kcal > 0 || $protein > 0) {
                    $loggedDays++;
                    $sumKcal += $kcal;
                    $sumProtein += $protein;
                }
                if ($hitProtein) {
                    $proteinHits++;
                }
                if ($hitCalories) {
                    $calorieHits++;
                }

                $series[] = [
                    'date' => $key,
                    'dow' => strtoupper(substr($d->format('D'), 0, 1)),
                    'label' => $d->format('M j'),
                    'is_today' => $d->isToday(),
                    'calories' => $kcal,
                    'protein_g' => $protein,
                    'carbs_g' => round((float) ($row->carbs ?? 0), 1),
                    'fat_g' => round((float) ($row->fat ?? 0), 1),
                    'hit_protein' => $hitProtein,
                    'hit_calories' => $hitCalories,
                ];
            }

            return [
                'days' => $series,
                'target_calories' => $targetKcal,
                'target_protein_g' => $targetProtein,
                'logged_days' => $loggedDays,
                'avg_calories' => $loggedDays > 0 ? (int) round($sumKcal / $loggedDays) : 0,
                'avg_protein_g' => $loggedDays > 0 ? round($sumProtein / $loggedDays, 1) : 0,
                'protein_days_hit' => $proteinHits,
                'calorie_days_hit' => $calorieHits,
            ];
        });
    }

    /**
     * List of exercises the user has completed working sets for (for 1RM Progression Chart picker).
     */
    public function getTrainedExercisesSummary(User $user): array
    {
        $ver = self::userCacheVersion($user->id);
        $cacheKey = "ascend:trained_ex:{$user->id}:v{$ver}";

        return Cache::remember($cacheKey, 120, function () use ($user) {
            $sets = WorkoutSet::query()
                ->with(['exercise:id,name,equipment,primary_muscle', 'workout:id,started_at'])
                ->where('completed', true)
                ->where('set_type', '!=', 'warmup')
                ->whereHas('workout', fn ($q) => $q->where('user_id', $user->id)->whereNotNull('finished_at'))
                ->get();

            return $sets
                ->groupBy('exercise_id')
                ->map(function ($group) {
                    $ex = $group->first()->exercise;
                    if (! $ex) {
                        return null;
                    }
                    $best1rm = 0.0;
                    $workoutIds = [];
                    $lastAt = null;
                    foreach ($group as $s) {
                        $workoutIds[$s->workout_id] = true;
                        $e1rm = $s->estimated_1rm > 0
                            ? (float) $s->estimated_1rm
                            : (((float) $s->weight_kg > 0 && (int) $s->reps > 0)
                                ? round((float) $s->weight_kg * (1 + ((int) $s->reps / 30)), 1)
                                : 0.0);
                        if ($e1rm > $best1rm) {
                            $best1rm = $e1rm;
                        }
                        $at = $s->workout?->started_at;
                        if ($at && (! $lastAt || $at->gt($lastAt))) {
                            $lastAt = $at;
                        }
                    }

                    return [
                        'id' => $ex->id,
                        'name' => $ex->name,
                        'equipment' => $ex->equipment,
                        'primary_muscle' => $ex->primary_muscle,
                        'sessions_count' => count($workoutIds),
                        'best_1rm' => round($best1rm, 1),
                        'last_trained' => $lastAt?->toDateString(),
                    ];
                })
                ->filter()
                ->sortByDesc('last_trained')
                ->values()
                ->all();
        });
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
