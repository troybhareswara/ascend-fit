<?php

namespace App\Http\Controllers;

use App\Models\Exercise;
use App\Models\Routine;
use App\Models\RoutineExercise;
use App\Models\Workout;
use App\Models\WorkoutPhoto;
use App\Models\WorkoutSet;
use App\Services\AnalyticsService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

class TrainController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();

        return Inertia::render('Train/Index', [
            'routines' => $user->routines()->with(['exercises.exercise'])->get(),
            'activeWorkout' => $user->workouts()->whereNull('finished_at')->first(),
            'recentWorkouts' => $user->workouts()
                ->whereNotNull('finished_at')
                ->withCount('photos')
                ->with('photos')
                ->take(8)
                ->get(),
            'recentRuns' => $user->runs()
                ->select(['id', 'user_id', 'title', 'activity_type', 'started_at', 'distance_km', 'duration_seconds', 'avg_pace_sec_per_km', 'calories', 'elevation_gain_m', 'route_points'])
                ->take(4)
                ->get(),
            'exerciseLibrary' => Exercise::whereNull('user_id')
                ->orWhere('user_id', $user->id)
                ->orderBy('name')
                ->get(),
        ]);
    }

    public function storeRoutine(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:80'],
            'muscles_summary' => ['nullable', 'string', 'max:120'],
            'estimated_minutes' => ['nullable', 'integer', 'min:10', 'max:180'],
            'exercise_ids' => ['required', 'array', 'min:1'],
            'exercise_ids.*' => ['integer', 'exists:exercises,id'],
        ]);

        $routine = Routine::create([
            'user_id' => $request->user()->id,
            'name' => $data['name'],
            'muscles_summary' => $data['muscles_summary'] ?: 'Custom Split',
            'estimated_minutes' => $data['estimated_minutes'] ?? 50,
            'sort_order' => $request->user()->routines()->count(),
        ]);

        foreach ($data['exercise_ids'] as $idx => $exId) {
            RoutineExercise::create([
                'routine_id' => $routine->id,
                'exercise_id' => $exId,
                'target_sets' => 3,
                'target_reps' => '8-12',
                'rest_seconds' => 90,
                'sort_order' => $idx,
            ]);
        }

        return back()->with('success', "Routine \"{$routine->name}\" created.");
    }

    public function updateRoutine(Request $request, Routine $routine): RedirectResponse
    {
        abort_unless($routine->user_id === $request->user()->id, 403);

        $data = $request->validate([
            'name' => ['required', 'string', 'max:80'],
            'muscles_summary' => ['nullable', 'string', 'max:120'],
            'estimated_minutes' => ['nullable', 'integer', 'min:10', 'max:180'],
            'exercise_ids' => ['required', 'array', 'min:1'],
            'exercise_ids.*' => ['integer', 'exists:exercises,id'],
        ]);

        $routine->update([
            'name' => $data['name'],
            'muscles_summary' => $data['muscles_summary'] ?: 'Custom Split',
            'estimated_minutes' => $data['estimated_minutes'] ?? 50,
        ]);

        $routine->exercises()->delete();
        foreach ($data['exercise_ids'] as $idx => $exId) {
            RoutineExercise::create([
                'routine_id' => $routine->id,
                'exercise_id' => $exId,
                'target_sets' => 3,
                'target_reps' => '8-12',
                'rest_seconds' => 90,
                'sort_order' => $idx,
            ]);
        }

        return back()->with('success', "Routine \"{$routine->name}\" updated.");
    }

    public function deleteRoutine(Request $request, Routine $routine): RedirectResponse
    {
        abort_unless($routine->user_id === $request->user()->id, 403);
        $name = $routine->name;
        $routine->delete();

        return back()->with('success', "Routine \"{$name}\" deleted.");
    }

    public function startWorkout(Request $request): RedirectResponse
    {
        $user = $request->user();
        $routineId = $request->input('routine_id');
        $routine = $routineId
            ? $user->routines()->with(['exercises.exercise'])->find($routineId)
            : null;

        $workout = Workout::create([
            'user_id' => $user->id,
            'routine_id' => $routine?->id,
            'name' => $routine?->name ?? ($request->input('name') ?: 'Quick Workout'),
            'started_at' => now(),
        ]);

        if ($routine) {
            foreach ($routine->exercises as $re) {
                $prevSets = WorkoutSet::where('exercise_id', $re->exercise_id)
                    ->where('completed', true)
                    ->whereHas('workout', fn ($q) => $q->where('user_id', $user->id)->whereNotNull('finished_at'))
                    ->latest('id')
                    ->take($re->target_sets)
                    ->get()
                    ->reverse()
                    ->values();

                for ($i = 0; $i < $re->target_sets; $i++) {
                    $prev = $prevSets->get($i);
                    WorkoutSet::create([
                        'workout_id' => $workout->id,
                        'exercise_id' => $re->exercise_id,
                        'set_number' => $i + 1,
                        'set_type' => 'working',
                        'weight_kg' => $prev?->weight_kg ?? 0,
                        'reps' => $prev?->reps ?? 8,
                        'completed' => false,
                    ]);
                }
            }
        }

        return redirect()->route('train.active', $workout);
    }

    public function active(Request $request, Workout $workout): Response
    {
        abort_unless($workout->user_id === $request->user()->id, 403);

        $workout->load(['sets.exercise', 'photos']);

        // Previous session ghost map keyed by exercise_id + set_number
        $exerciseIds = $workout->sets->pluck('exercise_id')->unique()->values();
        $previousMap = [];
        foreach ($exerciseIds as $exId) {
            $lastWorkoutId = WorkoutSet::where('exercise_id', $exId)
                ->where('completed', true)
                ->whereHas('workout', fn ($q) => $q->where('user_id', $request->user()->id)->where('id', '!=', $workout->id)->whereNotNull('finished_at'))
                ->latest('id')
                ->value('workout_id');

            if ($lastWorkoutId) {
                $prevSets = WorkoutSet::where('workout_id', $lastWorkoutId)
                    ->where('exercise_id', $exId)
                    ->orderBy('set_number')
                    ->get();
                foreach ($prevSets as $ps) {
                    $previousMap["{$exId}:{$ps->set_number}"] = "{$ps->weight_kg} × {$ps->reps}";
                }
            }
        }

        return Inertia::render('Train/Active', [
            'workout' => $workout,
            'previousMap' => $previousMap,
            'exerciseLibrary' => Exercise::whereNull('user_id')
                ->orWhere('user_id', $request->user()->id)
                ->orderBy('name')
                ->get(),
        ]);
    }

    public function addSet(Request $request, Workout $workout): JsonResponse
    {
        abort_unless($workout->user_id === $request->user()->id, 403);

        $data = $request->validate([
            'exercise_id' => ['required', 'exists:exercises,id'],
            'set_type' => ['nullable', 'in:warmup,working,drop,failure'],
            'weight_kg' => ['nullable', 'numeric', 'min:0', 'max:999'],
            'reps' => ['nullable', 'integer', 'min:0', 'max:200'],
        ]);

        $nextNum = $workout->sets()->where('exercise_id', $data['exercise_id'])->count() + 1;
        $lastSet = $workout->sets()->where('exercise_id', $data['exercise_id'])->latest('id')->first();

        $set = WorkoutSet::create([
            'workout_id' => $workout->id,
            'exercise_id' => $data['exercise_id'],
            'set_number' => $nextNum,
            'set_type' => $data['set_type'] ?? 'working',
            'weight_kg' => $data['weight_kg'] ?? ($lastSet?->weight_kg ?? 20),
            'reps' => $data['reps'] ?? ($lastSet?->reps ?? 8),
            'completed' => false,
        ]);

        return response()->json($set->load('exercise'));
    }

    public function updateSet(Request $request, Workout $workout, WorkoutSet $set): JsonResponse
    {
        abort_unless($workout->user_id === $request->user()->id && $set->workout_id === $workout->id, 403);

        $data = $request->validate([
            'weight_kg' => ['sometimes', 'numeric', 'min:0', 'max:999'],
            'reps' => ['sometimes', 'integer', 'min:0', 'max:200'],
            'set_type' => ['sometimes', 'in:warmup,working,drop,failure'],
            'completed' => ['sometimes', 'boolean'],
        ]);

        $weight = (float) ($data['weight_kg'] ?? $set->weight_kg);
        $reps = (int) ($data['reps'] ?? $set->reps);
        $completed = (bool) ($data['completed'] ?? $set->completed);
        $type = $data['set_type'] ?? $set->set_type;

        $est1rm = ($weight > 0 && $reps > 0) ? round($weight * (1 + ($reps / 30)), 1) : 0;
        $isPr = false;

        if ($completed && $type !== 'warmup' && $est1rm > 0) {
            $bestPrior = (float) WorkoutSet::where('exercise_id', $set->exercise_id)
                ->where('id', '!=', $set->id)
                ->where('completed', true)
                ->whereHas('workout', fn ($q) => $q->where('user_id', $request->user()->id))
                ->max('estimated_1rm');

            $isPr = $bestPrior > 0 && $est1rm > $bestPrior;
        }

        $set->update([
            'weight_kg' => $weight,
            'reps' => $reps,
            'set_type' => $type,
            'completed' => $completed,
            'estimated_1rm' => $est1rm,
            'is_pr' => $isPr,
        ]);

        if ($workout->finished_at !== null) {
            $this->recalculateWorkoutTotals($workout);
            AnalyticsService::forgetAiContextCache($request->user()->id);
        }

        return response()->json($set->fresh('exercise'));
    }

    public function deleteSet(Request $request, Workout $workout, WorkoutSet $set): JsonResponse
    {
        abort_unless($workout->user_id === $request->user()->id && $set->workout_id === $workout->id, 403);
        $set->delete();

        if ($workout->finished_at !== null) {
            $this->recalculateWorkoutTotals($workout);
            AnalyticsService::forgetAiContextCache($request->user()->id);
        }

        return response()->json(['deleted' => true]);
    }

    public function uploadPhoto(Request $request, Workout $workout): JsonResponse
    {
        abort_unless($workout->user_id === $request->user()->id, 403);

        if ($workout->photos()->count() >= 4) {
            return response()->json(['message' => 'Maximum of 4 proof photos per workout session.'], 422);
        }

        $data = $request->validate([
            'photo' => ['required', 'image', 'max:6144'],
            'caption' => ['nullable', 'string', 'max:160'],
            'is_private' => ['nullable', 'boolean'],
        ]);

        $path = $request->file('photo')->store("workout-photos/{$request->user()->id}", 'public');

        $photo = WorkoutPhoto::create([
            'workout_id' => $workout->id,
            'user_id' => $request->user()->id,
            'path' => $path,
            'caption' => $data['caption'] ?? null,
            'is_private' => (bool) ($data['is_private'] ?? false),
        ]);

        return response()->json($photo);
    }

    public function deletePhoto(Request $request, Workout $workout, WorkoutPhoto $photo): JsonResponse
    {
        abort_unless(
            $workout->user_id === $request->user()->id && $photo->workout_id === $workout->id,
            403
        );

        Storage::disk('public')->delete($photo->path);
        $photo->delete();

        return response()->json(['deleted' => true]);
    }

    public function finish(Request $request, Workout $workout): RedirectResponse
    {
        abort_unless($workout->user_id === $request->user()->id, 403);

        $data = $request->validate([
            'name' => ['nullable', 'string', 'max:120'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        [$totalVol, $prs] = $this->computeWorkoutTotals($workout);

        $workout->update([
            'name' => ! empty($data['name']) ? trim($data['name']) : $workout->name,
            'finished_at' => $workout->finished_at ?? now(),
            'duration_seconds' => $workout->finished_at
                ? max(60, (int) $workout->duration_seconds)
                : max(60, (int) $workout->started_at->diffInSeconds(now())),
            'total_volume_kg' => round($totalVol, 1),
            'pr_count' => $prs,
            'notes' => $data['notes'] ?? $workout->notes,
        ]);

        AnalyticsService::forgetAiContextCache($request->user()->id);

        return redirect()->route('train.index')->with('success', "Workout \"{$workout->name}\" complete · ".number_format($totalVol, 0).' kg volume!');
    }

    public function updateSession(Request $request, Workout $workout): RedirectResponse
    {
        abort_unless($workout->user_id === $request->user()->id, 403);

        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'duration_minutes' => ['nullable', 'integer', 'min:1', 'max:480'],
            'notes' => ['nullable', 'string', 'max:500'],
        ]);

        [$totalVol, $prs] = $this->computeWorkoutTotals($workout);

        $workout->update([
            'name' => trim($data['name']),
            'duration_seconds' => isset($data['duration_minutes'])
                ? ((int) $data['duration_minutes']) * 60
                : max(60, (int) $workout->duration_seconds),
            'total_volume_kg' => round($totalVol, 1),
            'pr_count' => $prs,
            'notes' => $data['notes'] ?? null,
        ]);

        AnalyticsService::forgetAiContextCache($request->user()->id);

        return redirect()->route('train.index')->with(
            'success',
            "Session \"{$workout->name}\" updated · ".number_format($totalVol, 0).' kg volume.'
        );
    }

    public function deleteSession(Request $request, Workout $workout): RedirectResponse
    {
        abort_unless($workout->user_id === $request->user()->id, 403);

        foreach ($workout->photos as $photo) {
            Storage::disk('public')->delete($photo->path);
        }

        $name = $workout->name;
        $workout->delete();
        AnalyticsService::forgetAiContextCache($request->user()->id);

        return redirect()->route('train.index')->with('success', "Session \"{$name}\" deleted.");
    }

    public function cancel(Request $request, Workout $workout): RedirectResponse
    {
        abort_unless($workout->user_id === $request->user()->id, 403);

        foreach ($workout->photos as $photo) {
            Storage::disk('public')->delete($photo->path);
        }

        $name = $workout->name;
        $workout->delete();
        AnalyticsService::forgetAiContextCache($request->user()->id);

        return redirect()->route('train.index')->with('success', "Workout \"{$name}\" discarded.");
    }

    /**
     * @return array{0: float, 1: int}
     */
    private function computeWorkoutTotals(Workout $workout): array
    {
        $completedSets = $workout->sets()->where('completed', true)->get();
        $totalVol = (float) $completedSets
            ->where('set_type', '!=', 'warmup')
            ->sum(fn ($s) => (float) $s->weight_kg * (int) $s->reps);
        $prs = $completedSets->where('is_pr', true)->count();

        return [$totalVol, $prs];
    }

    private function recalculateWorkoutTotals(Workout $workout): void
    {
        [$totalVol, $prs] = $this->computeWorkoutTotals($workout);
        $workout->update([
            'total_volume_kg' => round($totalVol, 1),
            'pr_count' => $prs,
        ]);
    }
}
