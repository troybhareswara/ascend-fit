<?php

namespace App\Http\Controllers;

use App\Models\UserIntegration;
use App\Services\GeminiService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class SettingsController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('Settings/Index');
    }

    public function saveGemini(Request $request, GeminiService $gemini): RedirectResponse
    {
        $data = $request->validate([
            'gemini_api_key' => ['nullable', 'string', 'min:20', 'max:200'],
            'gemini_vision_model' => ['nullable', 'string', 'max:100'],
            'gemini_chat_model' => ['nullable', 'string', 'max:100'],
        ]);

        $integration = UserIntegration::firstOrCreate(['user_id' => $request->user()->id]);
        $apiKeyToCheck = ! empty($data['gemini_api_key']) ? trim($data['gemini_api_key']) : $integration->gemini_api_key;

        if (! $apiKeyToCheck) {
            return back()->with('error', 'Enter your Gemini API key from Google AI Studio first.');
        }

        try {
            $detected = $gemini->detectAccountModels($apiKeyToCheck);

            $integration->update([
                'gemini_api_key' => $apiKeyToCheck,
                'gemini_available_models' => $detected['models'],
                'gemini_vision_model' => $data['gemini_vision_model'] ?: $detected['recommended_vision'],
                'gemini_chat_model' => $data['gemini_chat_model'] ?: $detected['recommended_chat'],
            ]);

            $count = count($detected['models']);

            return back()->with('success', "Gemini connected! {$count} active models detected · Vision: {$integration->gemini_vision_model} · Chat: {$integration->gemini_chat_model}");
        } catch (\Throwable $e) {
            return back()->with('error', 'Gemini connection failed: '.$e->getMessage());
        }
    }
}
