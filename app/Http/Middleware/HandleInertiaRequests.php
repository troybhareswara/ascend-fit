<?php

namespace App\Http\Middleware;

use App\Services\AnalyticsService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    protected $rootView = 'app';

    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    public function share(Request $request): array
    {
        $user = $request->user();
        $profile = null;
        $integrations = null;
        $aiContext = null;

        if ($user) {
            $profile = $user->profile;
            $int = $user->integration;

            if ($int) {
                $rawKey = $int->gemini_api_key;
                $maskedKey = $rawKey ? substr($rawKey, 0, 6).'••••••••'.substr($rawKey, -4) : null;

                $integrations = [
                    'gemini_connected' => ! empty($rawKey),
                    'gemini_key_masked' => $maskedKey,
                    'gemini_vision_model' => $int->gemini_vision_model,
                    'gemini_chat_model' => $int->gemini_chat_model,
                    'gemini_available_models' => $int->gemini_available_models ?? [],
                    'gemini_tokens_month' => (int) ($int->gemini_tokens_month ?? 0),
                ];
            }

            if ($profile && $request->isMethod('GET')) {
                $aiContext = Cache::remember(
                    AnalyticsService::aiContextCacheKey($user->id),
                    60,
                    fn () => app(AnalyticsService::class)->getCompactAiContext($user)
                );
            }
        }

        return [
            ...parent::share($request),
            'auth' => [
                'user' => $user ? [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'avatar' => $user->avatar,
                    'google_connected' => ! empty($user->google_id),
                    'onboarded' => ! is_null($user->onboarding_completed_at),
                    'is_admin' => $user->isAdmin(),
                ] : null,
            ],
            'profile' => $profile,
            'integrations' => $integrations,
            'aiContext' => $aiContext,
            'appMeta' => [
                'name' => 'Ascend',
                'domain' => 'ascend.bhareswara.site',
                'isLocal' => app()->environment('local'),
                'googleConfigured' => ! empty(config('services.google.client_id')),
            ],
            'flash' => [
                'success' => fn () => $request->session()->get('success'),
                'error' => fn () => $request->session()->get('error'),
            ],
        ];
    }
}
