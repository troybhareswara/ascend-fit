<?php

namespace App\Providers;

use App\Services\AnalyticsService;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        $this->app->scoped(AnalyticsService::class);
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        if (config('database.default') === 'sqlite') {
            $dbPath = (string) config('database.connections.sqlite.database');
            if ($dbPath !== '' && $dbPath !== ':memory:' && file_exists($dbPath)) {
                try {
                    DB::statement('PRAGMA journal_mode=WAL;');
                    DB::statement('PRAGMA synchronous=NORMAL;');
                    DB::statement('PRAGMA busy_timeout=5000;');
                    DB::statement('PRAGMA temp_store=MEMORY;');
                } catch (\Throwable) {
                    // Fallback gracefully if host restricts SQLite PRAGMAs
                }
            }
        }

        if (
            $this->app->environment('production')
            || str_starts_with((string) config('app.url'), 'https://')
        ) {
            URL::forceScheme('https');
        }

        RateLimiter::for('auth', function (Request $request) {
            return Limit::perMinute(15)->by($request->ip());
        });

        RateLimiter::for('ai', function (Request $request) {
            return Limit::perMinute(20)->by((string) ($request->user()?->id ?? $request->ip()));
        });

        RateLimiter::for('uploads', function (Request $request) {
            return Limit::perMinute(20)->by((string) ($request->user()?->id ?? $request->ip()));
        });
    }
}
