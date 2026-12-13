<?php

namespace App\Http\Controllers;

use App\Models\Run;
use App\Services\AnalyticsService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

class RunController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        $runs = $user->runs()->take(20)->get();

        return Inertia::render('Train/Run', [
            'runs' => $runs,
            'stats' => [
                'total_runs' => $user->runs()->count(),
                'total_km' => round((float) $user->runs()->sum('distance_km'), 2),
                'total_kcal' => (int) $user->runs()->sum('calories'),
            ],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'title' => ['required', 'string', 'max:120'],
            'activity_type' => ['required', 'in:run,walk,cycle,trail'],
            'started_at' => ['nullable', 'date'],
            'distance_km' => ['required', 'numeric', 'min:0.01', 'max:500'],
            'duration_seconds' => ['required', 'integer', 'min:10', 'max:172800'],
            'elevation_gain_m' => ['nullable', 'integer', 'min:0', 'max:20000'],
            'route_points' => ['nullable', 'array'],
            'splits' => ['nullable', 'array'],
            'notes' => ['nullable', 'string', 'max:500'],
            'photo' => ['nullable', 'image', 'max:6144'],
        ]);

        $user = $request->user();
        $weightKg = (float) ($user->profile?->current_weight_kg ?? 75);
        $distKm = round((float) $data['distance_km'], 3);
        $durationSec = (int) $data['duration_seconds'];

        // Pace in sec/km
        $avgPace = $distKm > 0 ? (int) round($durationSec / $distKm) : 0;

        // Evidence-based calorie estimate per km by activity type & body weight
        $kcalFactor = match ($data['activity_type']) {
            'walk' => 0.72,
            'cycle' => 0.45,
            'trail' => 1.15,
            default => 1.036, // standard running kcal/kg/km
        };
        $calories = (int) round($weightKg * $distKm * $kcalFactor);

        // Downsample very long GPS traces to <= 400 clean points to keep JSON snappy
        $points = $data['route_points'] ?? [];
        if (count($points) > 400) {
            $step = (int) ceil(count($points) / 400);
            $downsampled = [];
            foreach ($points as $idx => $pt) {
                if ($idx % $step === 0 || $idx === count($points) - 1) {
                    $downsampled[] = $pt;
                }
            }
            $points = $downsampled;
        }

        $photoPath = $request->hasFile('photo')
            ? $request->file('photo')->store("run-photos/{$user->id}", 'public')
            : null;

        $startedAt = ! empty($data['started_at']) ? $data['started_at'] : now()->subSeconds($durationSec);

        Run::create([
            'user_id' => $user->id,
            'title' => $data['title'],
            'activity_type' => $data['activity_type'],
            'started_at' => $startedAt,
            'finished_at' => now(),
            'distance_km' => $distKm,
            'duration_seconds' => $durationSec,
            'avg_pace_sec_per_km' => $avgPace,
            'calories' => $calories,
            'elevation_gain_m' => (int) ($data['elevation_gain_m'] ?? 0),
            'route_points' => $points,
            'splits' => $data['splits'] ?? [],
            'photo_path' => $photoPath,
            'notes' => $data['notes'] ?? null,
        ]);

        AnalyticsService::forgetAiContextCache($user->id);

        return redirect()->route('run.index')->with(
            'success',
            sprintf('%s saved · %.2f km · %d kcal added to Fuel!', $data['title'], $distKm, $calories)
        );
    }

    public function destroy(Request $request, Run $run): RedirectResponse
    {
        abort_unless($run->user_id === $request->user()->id, 403);

        if ($run->photo_path) {
            Storage::disk('public')->delete($run->photo_path);
        }

        $run->delete();
        AnalyticsService::forgetAiContextCache($request->user()->id);

        return back()->with('success', 'Run deleted.');
    }
}
