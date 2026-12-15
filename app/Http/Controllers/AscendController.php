<?php

namespace App\Http\Controllers;

use App\Models\StrengthGoal;
use App\Services\AnalyticsService;
use Carbon\Carbon;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class AscendController extends Controller
{
    public function index(Request $request, AnalyticsService $analytics): Response
    {
        $user = $request->user();
        $range = in_array($request->query('range'), ['week', 'month', 'year', 'all'], true)
            ? $request->query('range')
            : 'week';
        $month = $request->query('month');
        $year = $request->filled('year') ? (int) $request->query('year') : null;

        return Inertia::render('Ascend/Index', [
            'initialTab' => $request->query('tab', 'muscles'),
            'todayDate' => Carbon::today()->toDateString(),
            'muscleMap' => fn () => $analytics->getMuscleMap($user, $range),
            'calendar' => fn () => $analytics->getCalendarData($user, $month, $year),
            'weightLogs' => fn () => $user->weightLogs()
                ->reorder('logged_date', 'desc')
                ->orderByDesc('id')
                ->take(30)
                ->get()
                ->reverse()
                ->values(),
            'strengthGoals' => fn () => $user->strengthGoals()->get(),
            'proofPhotos' => fn () => $user->workoutPhotos()->with('workout:id,name,started_at,total_volume_kg,pr_count')->take(24)->get(),
            'nutritionAdherence' => fn () => $analytics->getNutritionAdherence($user, 7),
            'trainedExercises' => fn () => $analytics->getTrainedExercisesSummary($user),
        ]);
    }

    public function storeStrengthGoal(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'exercise_name' => ['required', 'string', 'max:100'],
            'current_kg' => ['required', 'numeric', 'min:0', 'max:999'],
            'target_kg' => ['required', 'numeric', 'min:1', 'max:999'],
        ]);

        StrengthGoal::create([
            'user_id' => $request->user()->id,
            ...$data,
        ]);

        return back()->with('success', "PR target added: {$data['exercise_name']} ({$data['target_kg']} kg).");
    }

    public function updateStrengthGoal(Request $request, StrengthGoal $goal): RedirectResponse
    {
        abort_unless($goal->user_id === $request->user()->id, 403);

        $data = $request->validate([
            'current_kg' => ['sometimes', 'numeric', 'min:0', 'max:999'],
            'target_kg' => ['sometimes', 'numeric', 'min:1', 'max:999'],
        ]);

        $goal->update($data);

        return back()->with('success', "Updated {$goal->exercise_name} goal.");
    }

    public function deleteStrengthGoal(Request $request, StrengthGoal $goal): RedirectResponse
    {
        abort_unless($goal->user_id === $request->user()->id, 403);
        $goal->delete();

        return back()->with('success', 'Strength goal removed.');
    }
}
