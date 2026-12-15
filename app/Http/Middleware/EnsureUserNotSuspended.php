<?php

namespace App\Http\Middleware;

use App\Models\User;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

class EnsureUserNotSuspended
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user) {
            if ($user->isSuspended() && ! $user->isAdmin()) {
                $reason = $user->suspended_reason;
                Auth::logout();
                $request->session()->invalidate();
                $request->session()->regenerateToken();

                $msg = 'Your Ascend account has been suspended.'
                    .($reason ? " Reason: {$reason}" : '');

                if ($request->expectsJson()) {
                    return response()->json(['message' => $msg], 403);
                }

                return redirect()->route('login')->with('error', $msg);
            }

            // Quietly track last active timestamp (throttled to once every 5 minutes)
            if (! $user->last_active_at || $user->last_active_at->lt(now()->subMinutes(5))) {
                User::whereKey($user->id)->update(['last_active_at' => now()]);
            }
        }

        return $next($request);
    }
}
