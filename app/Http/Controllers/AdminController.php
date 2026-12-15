<?php

namespace App\Http\Controllers;

use App\Models\AiUsageLog;
use App\Models\MealLog;
use App\Models\Run;
use App\Models\User;
use App\Models\UserIntegration;
use App\Models\Workout;
use App\Models\WorkoutPhoto;
use App\Services\AnalyticsService;
use App\Services\GeminiService;
use Carbon\Carbon;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class AdminController extends Controller
{
    public function index(Request $request): Response
    {
        $now = now();
        $todayStart = $now->copy()->startOfDay();
        $sevenDaysAgo = $now->copy()->subDays(6)->startOfDay();
        $thirtyDaysAgo = $now->copy()->subDays(29)->startOfDay();

        // 1. User & Core Platform Counts
        $users = User::query()
            ->with(['profile', 'integration'])
            ->withCount([
                'workouts as completed_workouts_count' => fn ($q) => $q->whereNotNull('finished_at'),
                'mealLogs as meals_count',
                'runs as runs_count',
                'workoutPhotos as photos_count',
                'routines as routines_count',
            ])
            ->orderByDesc('created_at')
            ->get();

        // Per-user AI telemetry aggregated cleanly in two tiny queries
        $aiByUserToday = AiUsageLog::query()
            ->where('created_at', '>=', $todayStart)
            ->selectRaw('user_id, COUNT(*) as reqs, COALESCE(SUM(total_tokens), 0) as tokens')
            ->groupBy('user_id')
            ->get()
            ->keyBy('user_id');

        $aiByUser30d = AiUsageLog::query()
            ->where('created_at', '>=', $thirtyDaysAgo)
            ->selectRaw('user_id, COUNT(*) as reqs, COALESCE(SUM(total_tokens), 0) as tokens')
            ->groupBy('user_id')
            ->get()
            ->keyBy('user_id');

        $userRows = $users->map(function (User $u) use ($aiByUserToday, $aiByUser30d) {
            $todayStats = $aiByUserToday->get($u->id);
            $monthStats = $aiByUser30d->get($u->id);
            $int = $u->integration;
            $prof = $u->profile;
            $rawKey = $int?->gemini_api_key;
            $maskedKey = $rawKey ? substr($rawKey, 0, 6).'••••'.substr($rawKey, -4) : null;

            return [
                'id' => $u->id,
                'name' => $u->name,
                'email' => $u->email,
                'avatar' => $u->avatar,
                'provider' => $u->google_id ? 'google' : 'email',
                'is_admin' => $u->isAdmin(),
                'onboarded' => ! is_null($u->onboarding_completed_at),
                'suspended' => $u->isSuspended(),
                'suspended_at' => $u->suspended_at?->toIso8601String(),
                'suspended_reason' => $u->suspended_reason,
                'created_at' => $u->created_at?->toIso8601String(),
                'last_active_at' => ($u->last_active_at ?? $u->updated_at)?->toIso8601String(),
                'gemini_connected' => ! empty($rawKey),
                'gemini_key_masked' => $maskedKey,
                'gemini_vision_model' => $int?->gemini_vision_model,
                'gemini_chat_model' => $int?->gemini_chat_model,
                'gemini_tokens_month' => (int) ($int?->gemini_tokens_month ?? 0),
                'workouts_count' => (int) $u->completed_workouts_count,
                'meals_count' => (int) $u->meals_count,
                'runs_count' => (int) $u->runs_count,
                'photos_count' => (int) $u->photos_count,
                'routines_count' => (int) $u->routines_count,
                'ai_requests_today' => (int) ($todayStats->reqs ?? 0),
                'ai_tokens_today' => (int) ($todayStats->tokens ?? 0),
                'ai_requests_30d' => (int) ($monthStats->reqs ?? 0),
                'ai_tokens_30d' => (int) ($monthStats->tokens ?? 0),
                'profile' => $prof ? [
                    'goal_mode' => $prof->goal_mode,
                    'target_calories' => (int) $prof->target_calories,
                    'target_protein_g' => (int) $prof->target_protein_g,
                    'weekly_gym_days' => (int) $prof->weekly_gym_days,
                    'current_weight_kg' => (float) $prof->current_weight_kg,
                ] : null,
            ];
        })->values();

        // 2. Overview KPIs
        $active7dCount = $users->filter(function (User $u) use ($sevenDaysAgo) {
            $ts = $u->last_active_at ?? $u->updated_at;

            return $ts && $ts->gte($sevenDaysAgo);
        })->count();

        $aiTodayAgg = AiUsageLog::query()
            ->where('created_at', '>=', $todayStart)
            ->selectRaw("COUNT(*) as reqs, COALESCE(SUM(total_tokens), 0) as tokens, SUM(CASE WHEN status != 'success' THEN 1 ELSE 0 END) as errs")
            ->first();

        $ai30dAgg = AiUsageLog::query()
            ->where('created_at', '>=', $thirtyDaysAgo)
            ->selectRaw("COUNT(*) as reqs, COALESCE(SUM(total_tokens), 0) as tokens, COALESCE(AVG(latency_ms), 0) as avg_latency, SUM(CASE WHEN status != 'success' THEN 1 ELSE 0 END) as errs, SUM(CASE WHEN status = 'rate_limited' THEN 1 ELSE 0 END) as rate_limited")
            ->first();

        $reqs30d = (int) ($ai30dAgg->reqs ?? 0);
        $errs30d = (int) ($ai30dAgg->errs ?? 0);

        $overview = [
            'total_users' => $users->count(),
            'active_7d_users' => $active7dCount,
            'suspended_users' => $users->filter(fn (User $u) => $u->isSuspended())->count(),
            'gemini_connected_users' => $users->filter(fn (User $u) => ! empty($u->integration?->gemini_api_key))->count(),
            'total_workouts' => Workout::whereNotNull('finished_at')->count(),
            'total_meals' => MealLog::count(),
            'total_runs' => Run::count(),
            'total_photos' => WorkoutPhoto::count(),
            'ai_requests_today' => (int) ($aiTodayAgg->reqs ?? 0),
            'ai_tokens_today' => (int) ($aiTodayAgg->tokens ?? 0),
            'ai_errors_today' => (int) ($aiTodayAgg->errs ?? 0),
            'ai_requests_30d' => $reqs30d,
            'ai_tokens_30d' => (int) ($ai30dAgg->tokens ?? 0),
            'ai_avg_latency_ms' => (int) round((float) ($ai30dAgg->avg_latency ?? 0)),
            'ai_error_rate_pct' => $reqs30d > 0 ? round(($errs30d / $reqs30d) * 100, 1) : 0.0,
            'ai_rate_limited_30d' => (int) ($ai30dAgg->rate_limited ?? 0),
        ];

        // 3. 7-Day AI Request & Token Telemetry
        $logs7d = AiUsageLog::query()
            ->where('created_at', '>=', $sevenDaysAgo)
            ->get(['created_at', 'total_tokens', 'status']);

        $byDate = [];
        foreach ($logs7d as $log) {
            $key = Carbon::parse($log->created_at)->toDateString();
            if (! isset($byDate[$key])) {
                $byDate[$key] = ['requests' => 0, 'tokens' => 0, 'errors' => 0, 'rate_limited' => 0];
            }
            $byDate[$key]['requests']++;
            $byDate[$key]['tokens'] += (int) $log->total_tokens;
            if ($log->status !== 'success') {
                $byDate[$key]['errors']++;
            }
            if ($log->status === 'rate_limited') {
                $byDate[$key]['rate_limited']++;
            }
        }

        $daily7d = [];
        for ($i = 6; $i >= 0; $i--) {
            $d = $now->copy()->subDays($i);
            $ds = $d->toDateString();
            $bucket = $byDate[$ds] ?? ['requests' => 0, 'tokens' => 0, 'errors' => 0, 'rate_limited' => 0];
            $daily7d[] = [
                'date' => $ds,
                'label' => $d->format('D'),
                'short_date' => $d->format('M j'),
                'requests' => $bucket['requests'],
                'tokens' => $bucket['tokens'],
                'errors' => $bucket['errors'],
                'rate_limited' => $bucket['rate_limited'],
            ];
        }

        $byFeature = AiUsageLog::query()
            ->where('created_at', '>=', $thirtyDaysAgo)
            ->selectRaw('feature, COUNT(*) as requests, COALESCE(SUM(total_tokens), 0) as tokens, COALESCE(AVG(latency_ms), 0) as avg_latency')
            ->groupBy('feature')
            ->orderByDesc('tokens')
            ->get()
            ->map(fn ($r) => [
                'feature' => $r->feature,
                'requests' => (int) $r->requests,
                'tokens' => (int) $r->tokens,
                'avg_latency_ms' => (int) round((float) $r->avg_latency),
            ])
            ->values();

        $byModel = AiUsageLog::query()
            ->where('created_at', '>=', $thirtyDaysAgo)
            ->selectRaw('model, COUNT(*) as requests, COALESCE(SUM(total_tokens), 0) as tokens, COALESCE(AVG(latency_ms), 0) as avg_latency')
            ->groupBy('model')
            ->orderByDesc('requests')
            ->get()
            ->map(fn ($r) => [
                'model' => $r->model,
                'requests' => (int) $r->requests,
                'tokens' => (int) $r->tokens,
                'avg_latency_ms' => (int) round((float) $r->avg_latency),
            ])
            ->values();

        $recentErrors = AiUsageLog::query()
            ->with('user:id,name,email')
            ->where('status', '!=', 'success')
            ->orderByDesc('created_at')
            ->limit(10)
            ->get()
            ->map(fn (AiUsageLog $l) => [
                'id' => $l->id,
                'user_name' => $l->user?->name ?? 'Deleted User',
                'user_email' => $l->user?->email ?? '—',
                'feature' => $l->feature,
                'model' => $l->model,
                'http_status' => $l->http_status,
                'status' => $l->status,
                'error_message' => $l->error_message ?? 'Unknown Gemini error',
                'created_at' => $l->created_at?->toIso8601String(),
            ])
            ->values();

        // 4. System Health & Storage Footprint
        $systemHealth = $this->collectSystemHealth();

        return Inertia::render('Admin/Index', [
            'overview' => $overview,
            'aiTelemetry' => [
                'daily_7d' => $daily7d,
                'by_feature' => $byFeature,
                'by_model' => $byModel,
                'recent_errors' => $recentErrors,
            ],
            'users' => $userRows,
            'systemHealth' => $systemHealth,
            'adminHasGeminiKey' => ! empty($request->user()?->integration?->gemini_api_key),
        ]);
    }

    public function updateUser(Request $request, User $user, GeminiService $gemini): RedirectResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'min:1', 'max:80'],
            'email' => ['required', 'email', 'max:120', Rule::unique('users', 'email')->ignore($user->id)],
            'goal_mode' => ['nullable', 'in:cut,bulk,recomp,maintain'],
            'target_calories' => ['nullable', 'integer', 'min:1000', 'max:6500'],
            'target_protein_g' => ['nullable', 'integer', 'min:40', 'max:400'],
            'weekly_gym_days' => ['nullable', 'integer', 'min:1', 'max:7'],
            'gemini_api_key' => ['nullable', 'string', 'min:10', 'max:255'],
            'copy_admin_gemini_key' => ['nullable', 'boolean'],
            'disconnect_gemini' => ['nullable', 'boolean'],
        ]);

        // Prevent the currently logged-in admin from accidentally removing their own admin email
        if ($user->id === $request->user()->id) {
            $admins = config('ascend.admin_emails', []);
            if (! in_array(strtolower(trim($data['email'])), $admins, true)) {
                return back()->with('error', 'Cannot change your own email outside ASCEND_ADMIN_EMAILS.');
            }
        }

        $user->update([
            'name' => trim($data['name']),
            'email' => strtolower(trim($data['email'])),
        ]);

        if ($user->profile) {
            $profileUpdates = array_filter([
                'goal_mode' => $data['goal_mode'] ?? null,
                'target_calories' => $data['target_calories'] ?? null,
                'target_protein_g' => $data['target_protein_g'] ?? null,
                'weekly_gym_days' => $data['weekly_gym_days'] ?? null,
            ], fn ($v) => ! is_null($v));

            if (! empty($profileUpdates)) {
                $user->profile()->update($profileUpdates);
                AnalyticsService::forgetAiContextCache($user->id);
            }
        }

        $keyNotice = '';

        if (! empty($data['disconnect_gemini'])) {
            if ($user->integration) {
                $user->integration()->update([
                    'gemini_api_key' => null,
                    'gemini_available_models' => null,
                ]);
                $keyNotice = ' Gemini API key cleared.';
            }
        } elseif (! empty($data['copy_admin_gemini_key']) || ! empty(trim((string) ($data['gemini_api_key'] ?? '')))) {
            $adminInt = $request->user()->integration()->first();
            $newKey = ! empty($data['copy_admin_gemini_key'])
                ? $adminInt?->gemini_api_key
                : trim((string) $data['gemini_api_key']);

            if (empty($newKey)) {
                return back()->with('error', 'Your admin account does not have a Gemini API key connected yet.');
            }

            $targetInt = UserIntegration::firstOrCreate(['user_id' => $user->id]);
            $visionModel = $adminInt?->gemini_vision_model ?: 'gemini-3.5-flash-lite';
            $chatModel = $adminInt?->gemini_chat_model ?: 'gemini-3.5-flash-lite';
            $availableModels = ! empty($data['copy_admin_gemini_key']) ? ($adminInt?->gemini_available_models ?? null) : null;

            // Auto-detect models (0-token) when pasting a dedicated key
            if (empty($data['copy_admin_gemini_key'])) {
                try {
                    $detected = $gemini->detectAccountModels($newKey);
                    $visionModel = $detected['recommended_vision'] ?? $visionModel;
                    $chatModel = $detected['recommended_chat'] ?? $chatModel;
                    $availableModels = $detected['models'] ?? null;
                } catch (\Throwable) {
                    // Save key anyway with safe Flash-Lite defaults if detection is momentarily unreachable
                }
            }

            $targetInt->update([
                'gemini_api_key' => $newKey,
                'gemini_vision_model' => $visionModel,
                'gemini_chat_model' => $chatModel,
                'gemini_available_models' => $availableModels,
            ]);

            $keyNotice = ! empty($data['copy_admin_gemini_key'])
                ? ' Assigned admin Gemini API key.'
                : ' Assigned new Gemini API key.';
        }

        return back()->with('success', "Updated {$user->name}'s account.{$keyNotice}");
    }

    public function toggleSuspend(Request $request, User $user): RedirectResponse
    {
        if ($user->isAdmin() || $user->id === $request->user()->id) {
            return back()->with('error', 'Admin accounts cannot be suspended.');
        }

        $data = $request->validate([
            'reason' => ['nullable', 'string', 'max:240'],
        ]);

        if ($user->isSuspended()) {
            $user->update([
                'suspended_at' => null,
                'suspended_reason' => null,
            ]);

            return back()->with('success', "Restored access for {$user->name}.");
        }

        $user->update([
            'suspended_at' => now(),
            'suspended_reason' => trim((string) ($data['reason'] ?? '')) ?: 'Suspended by administrator.',
        ]);

        return back()->with('success', "Suspended {$user->name}'s account.");
    }

    public function destroyUser(Request $request, User $user): RedirectResponse
    {
        if ($user->isAdmin() || $user->id === $request->user()->id) {
            return back()->with('error', 'Admin accounts cannot be deleted.');
        }

        $name = $user->name;

        // Clean up physical workout proof photos from public disk before cascading DB deletion
        $photoPaths = $user->workoutPhotos()->pluck('path')->filter()->all();
        if (! empty($photoPaths)) {
            Storage::disk('public')->delete($photoPaths);
        }

        $user->delete();

        return back()->with('success', "Permanently deleted {$name}'s account and all associated data.");
    }

    private function collectSystemHealth(): array
    {
        $driver = DB::getDriverName();
        $dbBytes = 0;

        if ($driver === 'sqlite') {
            $dbPath = (string) config('database.connections.sqlite.database');
            if ($dbPath && $dbPath !== ':memory:') {
                foreach ([$dbPath, $dbPath.'-wal', $dbPath.'-shm'] as $f) {
                    if (is_file($f)) {
                        $dbBytes += (int) filesize($f);
                    }
                }
            }
        }

        $photosBytes = 0;
        $photosCount = 0;
        $publicRoot = storage_path('app/public');
        if (is_dir($publicRoot)) {
            try {
                $iterator = new \RecursiveIteratorIterator(
                    new \RecursiveDirectoryIterator($publicRoot, \FilesystemIterator::SKIP_DOTS)
                );
                foreach ($iterator as $file) {
                    if ($file->isFile()) {
                        $photosBytes += $file->getSize();
                        $photosCount++;
                    }
                }
            } catch (\Throwable) {
                // Ignore unreadable directories on restricted hosts
            }
        }

        return [
            'db_driver' => $driver,
            'db_size_bytes' => $dbBytes,
            'storage_bytes' => $photosBytes,
            'storage_files_count' => $photosCount,
            'php_version' => PHP_VERSION,
            'laravel_version' => app()->version(),
            'app_env' => (string) config('app.env'),
            'session_driver' => (string) config('session.driver'),
            'cache_store' => (string) config('cache.default'),
            'timezone' => (string) config('app.timezone'),
            'allowed_emails' => config('ascend.allowed_emails', []),
            'admin_emails' => config('ascend.admin_emails', []),
        ];
    }
}
