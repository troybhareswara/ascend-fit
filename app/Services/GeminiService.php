<?php

namespace App\Services;

use App\Models\AiUsageLog;
use App\Models\Exercise;
use App\Models\User;
use App\Models\UserIntegration;
use Illuminate\Support\Facades\Http;
use RuntimeException;

class GeminiService
{
    private const BASE_URL = 'https://generativelanguage.googleapis.com/v1beta';

    private const EXCLUDED_SUBSTRINGS = [
        '-tts',
        '-image',
        '-audio',
        'embedding',
        'robotics',
        'computer-use',
        'aqa',
        'bisociate',
        'live',
        'veo',
        'imagen',
    ];

    /**
     * Free (0 token) call to detect all multimodal text/vision Gemini models active
     * on the user's Google account and recommend Vision + cheapest Flash-Lite models.
     */
    public function detectAccountModels(string $apiKey): array
    {
        $response = Http::timeout(15)->get(self::BASE_URL.'/models', [
            'key' => $apiKey,
            'pageSize' => 100,
        ]);

        if (! $response->successful()) {
            $msg = $response->json('error.message') ?? 'Invalid Gemini API key or unreachable Google AI API.';
            throw new RuntimeException($msg);
        }

        $models = collect($response->json('models', []))
            ->filter(fn ($m) => in_array('generateContent', $m['supportedGenerationMethods'] ?? [], true))
            ->map(function ($m) {
                $id = str_replace('models/', '', $m['name'] ?? '');

                return [
                    'id' => $id,
                    'display_name' => $m['displayName'] ?? $id,
                    'description' => $m['description'] ?? '',
                ];
            })
            ->filter(function ($m) {
                if (! str_starts_with($m['id'], 'gemini-')) {
                    return false;
                }
                foreach (self::EXCLUDED_SUBSTRINGS as $bad) {
                    if (str_contains(strtolower($m['id']), $bad)) {
                        return false;
                    }
                }

                return true;
            })
            ->values()
            ->all();

        $ids = array_column($models, 'id');

        // Priority for Food Vision (verified blazing fast 0.4-2s + full nutrition JSON)
        $visionPriority = [
            'gemini-3.5-flash-lite',
            'gemini-3.1-flash-lite',
            'gemini-flash-latest',
            'gemini-3-flash-preview',
            'gemini-4-hydrogen',
            'gemini-3.5-flash',
            'gemini-2.5-flash',
        ];

        // Priority for Chat & 1-Line Insights (cheapest & fastest)
        $chatPriority = [
            'gemini-3.5-flash-lite',
            'gemini-3.1-flash-lite',
            'gemini-flash-lite-latest',
            'gemini-2.5-flash-lite',
        ];

        $recommendedVision = $this->pickFirstAvailable($ids, $visionPriority) ?? ($ids[0] ?? 'gemini-3.5-flash-lite');
        $recommendedChat = $this->pickFirstAvailable($ids, $chatPriority) ?? ($ids[0] ?? 'gemini-3.5-flash-lite');

        return [
            'models' => $models,
            'recommended_vision' => $recommendedVision,
            'recommended_chat' => $recommendedChat,
        ];
    }

    /**
     * Analyze a meal photo or nutrition label via the user's Vision model and return
     * strict JSON with itemized breakdown + complete macro & micronutrient profile.
     */
    public function analyzeFoodImage(
        UserIntegration $integration,
        string $base64Image,
        string $mimeType,
        ?string $contextNote = null,
        string $mode = 'photo'
    ): array {
        $apiKey = $integration->gemini_api_key;
        if (! $apiKey) {
            throw new RuntimeException('Gemini API key is not configured. Add your Google AI Studio key in Settings.');
        }

        $model = $this->sanitizeModelId($integration->gemini_vision_model, 'gemini-3.5-flash-lite');
        $noteText = $contextNote ? "User context note: \"{$contextNote}\"." : 'No extra context note provided.';
        $modeDirective = $mode === 'label'
            ? 'This is a packaged food Nutrition Facts label. Read the exact values printed on the label per serving.'
            : 'This is a photo of a meal. Identify every visible food item, estimate realistic gram weights (use plate/utensil scale cues), account for hidden cooking oil/sauces, and calculate complete macro & micronutrient totals.';

        $prompt = <<<PROMPT
You are a precision sports nutritionist analyzing food for a fitness tracker called Ascend.
{$modeDirective}
{$noteText}

Return ONLY valid JSON in English matching this exact schema (all numbers must be numeric, never strings or null):
{
  "title": "Short meal title (e.g. Grilled Chicken Breast & White Rice)",
  "confidence": 92,
  "hidden_ingredients_note": "Short note about estimated oil/sauce/seasoning",
  "calories": 642,
  "protein_g": 56.0,
  "carbs_g": 64.0,
  "fat_g": 14.0,
  "nutrition_details": {
    "fiber_g": 5.4,
    "sugar_g": 3.1,
    "saturated_fat_g": 3.2,
    "unsaturated_fat_g": 9.8,
    "trans_fat_g": 0.0,
    "cholesterol_mg": 185,
    "sodium_mg": 520,
    "potassium_mg": 680,
    "vitamin_a_pct": 22,
    "vitamin_c_pct": 64,
    "vitamin_d_pct": 8,
    "vitamin_b12_pct": 42,
    "calcium_pct": 12,
    "iron_pct": 18,
    "magnesium_pct": 24,
    "zinc_pct": 28
  },
  "items": [
    {
      "name": "Grilled Chicken Breast",
      "grams": 160,
      "note": "High protein, low oil",
      "calories": 264,
      "protein_g": 49.0,
      "carbs_g": 0.0,
      "fat_g": 6.0
    }
  ]
}
PROMPT;

        $payload = [
            'contents' => [[
                'parts' => [
                    ['text' => $prompt],
                    ['inline_data' => [
                        'mime_type' => $mimeType,
                        'data' => $base64Image,
                    ]],
                ],
            ]],
            'generationConfig' => $this->fastGenerationConfig($model, 0.2, 2048),
        ];

        $feature = $mode === 'label' ? 'meal_label' : 'meal_photo';
        $response = $this->postWithFallback(
            $apiKey,
            $model,
            $integration->gemini_chat_model ?: 'gemini-3.5-flash-lite',
            $payload,
            18,
            $integration,
            $feature,
            900
        );

        $rawText = $this->extractResponseText($response->json());
        $decoded = $this->decodeJsonObject($rawText);

        if (! is_array($decoded) || ! isset($decoded['calories'])) {
            throw new RuntimeException('Incomplete Gemini response format. Retake the photo with clearer lighting or switch the Vision model in Settings.');
        }

        return $this->normalizeFoodResult($decoded);
    }

    /**
     * Quick text meal logger using the cheapest Flash-Lite model.
     */
    public function analyzeFoodText(UserIntegration $integration, string $description): array
    {
        $apiKey = $integration->gemini_api_key;
        if (! $apiKey) {
            throw new RuntimeException('Gemini API key is not configured in Settings.');
        }

        $model = $this->sanitizeModelId($integration->gemini_chat_model, 'gemini-2.5-flash-lite');
        $prompt = <<<PROMPT
Parse this meal description into complete sports nutrition JSON (numbers only, no markdown):
Meal: "{$description}"
Schema:
{"title":"","confidence":88,"hidden_ingredients_note":"","calories":0,"protein_g":0,"carbs_g":0,"fat_g":0,"nutrition_details":{"fiber_g":0,"sugar_g":0,"saturated_fat_g":0,"unsaturated_fat_g":0,"trans_fat_g":0,"cholesterol_mg":0,"sodium_mg":0,"potassium_mg":0,"vitamin_a_pct":0,"vitamin_c_pct":0,"vitamin_d_pct":0,"vitamin_b12_pct":0,"calcium_pct":0,"iron_pct":0,"magnesium_pct":0,"zinc_pct":0},"items":[{"name":"","grams":100,"note":"","calories":0,"protein_g":0,"carbs_g":0,"fat_g":0}]}
PROMPT;

        $payload = [
            'contents' => [['parts' => [['text' => $prompt]]]],
            'generationConfig' => $this->fastGenerationConfig($model, 0.2, 1536),
        ];

        $response = $this->postWithFallback(
            $apiKey,
            $model,
            $integration->gemini_vision_model,
            $payload,
            35,
            $integration,
            'meal_text',
            450
        );

        $decoded = $this->decodeJsonObject($this->extractResponseText($response->json()));

        if (! is_array($decoded) || ! isset($decoded['calories'])) {
            throw new RuntimeException('Could not parse meal text. Try being more specific (e.g. 150g grilled chicken + 150g white rice).');
        }

        return $this->normalizeFoodResult($decoded);
    }

    /**
     * Contextual Ask Ascend assistant using the cheapest Flash-Lite model + compact ~200-token snapshot.
     * When the user requests a workout routine/split/program, injects the compact exercise catalog and
     * returns structured, 1-tap saveable routines mapped to real database Exercise IDs.
     */
    public function askAscend(User $user, string $question, array $contextSnapshot): array
    {
        $integration = $user->integration;
        if (! $integration || ! $integration->gemini_api_key) {
            throw new RuntimeException('Connect your Gemini API key in Settings to enable Ask Ascend.');
        }

        $model = $this->sanitizeModelId($integration->gemini_chat_model, 'gemini-2.5-flash-lite');
        $ctxJson = json_encode($contextSnapshot, JSON_UNESCAPED_UNICODE);

        $isRoutineRequest = $this->looksLikeRoutineRequest($question);
        $catalogBlock = '';
        $routinesSchemaBlock = '';
        $availableExercises = collect();

        if ($isRoutineRequest) {
            $availableExercises = Exercise::whereNull('user_id')
                ->orWhere('user_id', $user->id)
                ->orderBy('id')
                ->get(['id', 'name', 'primary_muscle', 'equipment']);

            $catalogLines = $availableExercises
                ->map(fn ($e) => "{$e->id}:{$e->name}")
                ->implode(' | ');

            $catalogBlock = "\nAvailable Ascend Exercise Catalog (id:Name — ALWAYS pick exercise_id from this catalog when building routines):\n{$catalogLines}\n";
            $routinesSchemaBlock = <<<'SCHEMA'
,
  "routines": [
    {
      "name": "Short routine name (e.g. Push Hypertrophy)",
      "muscles_summary": "Chest · Delts · Triceps",
      "estimated_minutes": 50,
      "exercises": [
        {
          "exercise_id": 1,
          "name": "Exact catalog exercise name",
          "target_sets": 3,
          "target_reps": "8-12",
          "rest_seconds": 90
        }
      ]
    }
  ]
SCHEMA;
        }

        $routineGuidance = $isRoutineRequest
            ? 'Because the user is asking for a routine/program/workout plan, populate the "routines" array (1 to 4 routines max, 4 to 7 exercises per routine) using valid exercise_id values from the Available Ascend Exercise Catalog.'
            : 'Leave "routines" as an empty array [] unless the user explicitly asks to design a workout routine.';

        $prompt = <<<PROMPT
You are Ascend Coach — a concise, high-precision strength & nutrition assistant.
Reply in concise, direct English with zero fluff and at most 2 short actionable cards.
{$routineGuidance}
Live user context snapshot (~200 tokens): {$ctxJson}{$catalogBlock}
User question: "{$question}"

Return STRICT JSON:
{
  "reply": "Short clear summary answer (max 3 sentences)",
  "cards": [
    {
      "tag": "01 · QUICK ACTION",
      "tone": "success",
      "body": "Specific numbers (kcal, protein, sets/reps)",
      "action_label": null
    }
  ]{$routinesSchemaBlock}
}
PROMPT;

        $payload = [
            'contents' => [['parts' => [['text' => $prompt]]]],
            'generationConfig' => $this->fastGenerationConfig($model, 0.35, $isRoutineRequest ? 1800 : 1024),
        ];

        $response = $this->postWithFallback(
            $integration->gemini_api_key,
            $model,
            $integration->gemini_vision_model,
            $payload,
            35,
            $integration,
            'ask_ascend',
            320
        );

        $tokens = (int) $response->json('usageMetadata.totalTokenCount', 320);

        $raw = $this->extractResponseText($response->json());
        $parsed = $this->decodeJsonObject($raw);

        $normalizedRoutines = [];
        if (is_array($parsed['routines'] ?? null) && ! empty($parsed['routines'])) {
            if ($availableExercises->isEmpty()) {
                $availableExercises = Exercise::whereNull('user_id')
                    ->orWhere('user_id', $user->id)
                    ->orderBy('id')
                    ->get(['id', 'name', 'primary_muscle', 'equipment']);
            }
            $normalizedRoutines = $this->normalizeSuggestedRoutines($parsed['routines'], $availableExercises);
        }

        return [
            'reply' => $parsed['reply'] ?? $raw,
            'cards' => is_array($parsed['cards'] ?? null) ? $parsed['cards'] : [],
            'routines' => $normalizedRoutines,
            'model' => $model,
            'tokens_used' => $tokens,
        ];
    }

    /**
     * Detect whether the user's prompt is asking for a workout routine, split, or training plan
     * (supports both English and Indonesian phrasing).
     */
    private function looksLikeRoutineRequest(string $question): bool
    {
        $q = strtolower($question);
        $keywords = [
            'routine', 'routines', 'split', 'program', 'workout', 'plan', 'ppl',
            'push', 'pull', 'legs', 'upper', 'lower', 'full body', 'bro split',
            'hypertrophy', 'strength', 'schedule', 'buatkan', 'bikin', 'buatin',
            'latihan', 'jadwal', 'menu gym', 'program gym', 'chest day', 'back day',
            'arm day', 'leg day', 'shoulder', 'machine only',
        ];

        foreach ($keywords as $kw) {
            if (str_contains($q, $kw)) {
                return true;
            }
        }

        return false;
    }

    /**
     * Match every AI-suggested routine exercise to a verified Exercise in Ascend's database.
     */
    private function normalizeSuggestedRoutines(array $rawRoutines, \Illuminate\Support\Collection $catalog): array
    {
        $byId = $catalog->keyBy('id');
        $byNameLower = $catalog->keyBy(fn ($e) => strtolower($e->name));

        $result = [];
        foreach (array_slice($rawRoutines, 0, 5) as $r) {
            if (! is_array($r) || empty($r['name']) || ! is_array($r['exercises'] ?? null)) {
                continue;
            }

            $matchedExercises = [];
            $seenIds = [];

            foreach ($r['exercises'] as $ex) {
                if (! is_array($ex)) {
                    continue;
                }

                $found = null;
                $rawId = isset($ex['exercise_id']) ? (int) $ex['exercise_id'] : 0;
                if ($rawId > 0 && $byId->has($rawId)) {
                    $found = $byId->get($rawId);
                }

                // Fallback: exact or fuzzy name match against catalog
                if (! $found && ! empty($ex['name'])) {
                    $needle = strtolower(trim((string) $ex['name']));
                    if ($byNameLower->has($needle)) {
                        $found = $byNameLower->get($needle);
                    } else {
                        $bestScore = 0;
                        foreach ($catalog as $candidate) {
                            $candLower = strtolower($candidate->name);
                            if (str_contains($candLower, $needle) || str_contains($needle, $candLower)) {
                                $found = $candidate;
                                break;
                            }
                            similar_text($needle, $candLower, $pct);
                            if ($pct > $bestScore && $pct >= 58) {
                                $bestScore = $pct;
                                $found = $candidate;
                            }
                        }
                    }
                }

                if (! $found || isset($seenIds[$found->id])) {
                    continue;
                }

                $seenIds[$found->id] = true;
                $matchedExercises[] = [
                    'exercise_id' => (int) $found->id,
                    'name' => $found->name,
                    'primary_muscle' => $found->primary_muscle,
                    'equipment' => $found->equipment,
                    'target_sets' => max(1, min(8, (int) ($ex['target_sets'] ?? 3))),
                    'target_reps' => substr(trim((string) ($ex['target_reps'] ?? '8-12')), 0, 20) ?: '8-12',
                    'rest_seconds' => max(30, min(300, (int) ($ex['rest_seconds'] ?? 90))),
                ];
            }

            if (empty($matchedExercises)) {
                continue;
            }

            $result[] = [
                'name' => substr(trim((string) $r['name']), 0, 80),
                'muscles_summary' => substr(trim((string) ($r['muscles_summary'] ?? 'AI Generated Split')), 0, 120) ?: 'AI Generated Split',
                'estimated_minutes' => max(15, min(180, (int) ($r['estimated_minutes'] ?? (count($matchedExercises) * 10)))),
                'exercises' => $matchedExercises,
            ];
        }

        return $result;
    }

    /**
     * Build low-latency generationConfig — disables deep thinking on 2.5 Flash/Flash-Lite
     * so structured JSON food scans finish in ~1.5-3s instead of 8-15s.
     */
    private function fastGenerationConfig(string $model, float $temperature, int $maxOutputTokens): array
    {
        $config = [
            'temperature' => $temperature,
            'maxOutputTokens' => $maxOutputTokens,
            'responseMimeType' => 'application/json',
        ];

        if (str_starts_with($model, 'gemini-2.5-flash')) {
            $config['thinkingConfig'] = ['thinkingBudget' => 0];
        }

        return $config;
    }

    /**
     * Post to Gemini with automatic timeout & error fallback:
     * 1) Catches cURL timeout/ConnectionException (e.g. slow/hung preview model)
     * 2) Strips thinkingConfig if rejected (400)
     * 3) Falls back cleanly to secondary fast model (gemini-3.5-flash-lite) instead of dropping the connection
     */
    private function postWithFallback(
        string $apiKey,
        string $primaryModel,
        ?string $fallbackModel,
        array $payload,
        int $timeout,
        ?UserIntegration $integration = null,
        string $feature = 'ask_ascend',
        int $defaultTokens = 400
    ) {
        $startedAt = microtime(true);
        $lastError = null;
        $lastStatus = 0;

        try {
            $response = Http::timeout($timeout)
                ->post(self::BASE_URL."/models/{$primaryModel}:generateContent?key={$apiKey}", $payload);

            if ($response->successful()) {
                $this->recordUsageSuccess($integration, $feature, $primaryModel, $response->json(), $startedAt, $defaultTokens);

                return $response;
            }

            $lastStatus = $response->status();

            // Retry same model without thinkingConfig if rejected with 400
            if ($response->status() === 400 && isset($payload['generationConfig']['thinkingConfig'])) {
                $cleanPayload = $payload;
                unset($cleanPayload['generationConfig']['thinkingConfig']);
                $retryClean = Http::timeout($timeout)
                    ->post(self::BASE_URL."/models/{$primaryModel}:generateContent?key={$apiKey}", $cleanPayload);
                if ($retryClean->successful()) {
                    $this->recordUsageSuccess($integration, $feature, $primaryModel, $retryClean->json(), $startedAt, $defaultTokens);

                    return $retryClean;
                }
                $lastStatus = $retryClean->status();
                $payload = $cleanPayload;
            }

            $lastError = $response->json('error.message') ?? "Gemini API error ({$response->status()}).";
        } catch (\Throwable $e) {
            $lastError = "Model {$primaryModel} timed out or unreachable.";
        }

        $fallbacks = array_values(array_unique(array_filter([
            $fallbackModel,
            'gemini-3.5-flash-lite',
            'gemini-3.1-flash-lite',
        ], fn ($m) => ! empty($m) && $m !== $primaryModel)));

        foreach ($fallbacks as $fb) {
            try {
                $fbPayload = $payload;
                unset($fbPayload['generationConfig']['thinkingConfig']);
                $retry = Http::timeout(20)
                    ->post(self::BASE_URL."/models/{$fb}:generateContent?key={$apiKey}", $fbPayload);
                if ($retry->successful()) {
                    $this->recordUsageSuccess($integration, $feature, $fb, $retry->json(), $startedAt, $defaultTokens);

                    return $retry;
                }
                $lastStatus = $retry->status();
                $lastError = $retry->json('error.message') ?? $lastError;
            } catch (\Throwable) {
                continue;
            }
        }

        $this->recordUsageError($integration, $feature, $primaryModel, $lastStatus, $lastError, $startedAt);

        throw new RuntimeException($lastError ?: 'Gemini API request failed. Try switching to gemini-3.5-flash-lite in Settings.');
    }

    private function recordUsageSuccess(
        ?UserIntegration $integration,
        string $feature,
        string $model,
        ?array $json,
        float $startedAt,
        int $defaultTokens
    ): void {
        if (! $integration) {
            return;
        }

        $meta = $json['usageMetadata'] ?? [];
        $promptTokens = max(0, (int) ($meta['promptTokenCount'] ?? 0));
        $outputTokens = max(0, (int) ($meta['candidatesTokenCount'] ?? 0));
        $totalTokens = max(0, (int) ($meta['totalTokenCount'] ?? ($promptTokens + $outputTokens ?: $defaultTokens)));
        $latencyMs = max(1, (int) round((microtime(true) - $startedAt) * 1000));

        $this->trackTokenUsage($integration, $totalTokens);

        try {
            AiUsageLog::create([
                'user_id' => $integration->user_id,
                'feature' => $feature,
                'model' => substr($model, 0, 80),
                'prompt_tokens' => $promptTokens,
                'output_tokens' => $outputTokens,
                'total_tokens' => $totalTokens,
                'latency_ms' => $latencyMs,
                'http_status' => 200,
                'status' => 'success',
                'created_at' => now(),
            ]);
        } catch (\Throwable) {
            // Never fail user requests due to telemetry logging
        }
    }

    private function recordUsageError(
        ?UserIntegration $integration,
        string $feature,
        string $model,
        int $httpStatus,
        ?string $errorMessage,
        float $startedAt
    ): void {
        if (! $integration) {
            return;
        }

        $latencyMs = max(1, (int) round((microtime(true) - $startedAt) * 1000));

        try {
            AiUsageLog::create([
                'user_id' => $integration->user_id,
                'feature' => $feature,
                'model' => substr($model, 0, 80),
                'prompt_tokens' => 0,
                'output_tokens' => 0,
                'total_tokens' => 0,
                'latency_ms' => $latencyMs,
                'http_status' => $httpStatus,
                'status' => $httpStatus === 429 ? 'rate_limited' : 'error',
                'error_message' => $errorMessage ? substr($errorMessage, 0, 250) : null,
                'created_at' => now(),
            ]);
        } catch (\Throwable) {
            // Never mask the original Gemini error
        }
    }

    /**
     * Extract actual non-thought text across all parts (critical for Gemini 2.5 / 3.5 / 4 thinking models).
     */
    private function extractResponseText(?array $json): string
    {
        $parts = $json['candidates'][0]['content']['parts'] ?? [];
        if (! is_array($parts)) {
            return '{}';
        }

        $chunks = [];
        foreach ($parts as $part) {
            if (($part['thought'] ?? false) === true) {
                continue;
            }
            if (isset($part['text']) && is_string($part['text'])) {
                $chunks[] = $part['text'];
            }
        }

        if (empty($chunks) && isset($parts[0]['text'])) {
            return (string) $parts[0]['text'];
        }

        return implode("\n", $chunks);
    }

    private function decodeJsonObject(string $raw): ?array
    {
        $clean = trim($raw);
        $clean = preg_replace('/^```(?:json)?\s*/i', '', $clean);
        $clean = trim(preg_replace('/\s*```$/', '', $clean));

        $decoded = json_decode($clean, true);
        if (is_array($decoded)) {
            return $decoded;
        }

        // Fallback: extract substring from first '{' to last '}'
        $start = strpos($clean, '{');
        $end = strrpos($clean, '}');
        if ($start !== false && $end !== false && $end > $start) {
            $sub = substr($clean, $start, $end - $start + 1);
            $decoded = json_decode($sub, true);
            if (is_array($decoded)) {
                return $decoded;
            }
        }

        return null;
    }

    private function normalizeFoodResult(array $d): array
    {
        return [
            'title' => (string) ($d['title'] ?? 'Scanned Meal'),
            'confidence' => (int) ($d['confidence'] ?? 85),
            'hidden_ingredients_note' => (string) ($d['hidden_ingredients_note'] ?? ''),
            'calories' => (int) round((float) ($d['calories'] ?? 0)),
            'protein_g' => round((float) ($d['protein_g'] ?? 0), 1),
            'carbs_g' => round((float) ($d['carbs_g'] ?? 0), 1),
            'fat_g' => round((float) ($d['fat_g'] ?? 0), 1),
            'nutrition_details' => is_array($d['nutrition_details'] ?? null) ? $d['nutrition_details'] : [],
            'items' => is_array($d['items'] ?? null) ? $d['items'] : [],
        ];
    }

    private function sanitizeModelId(?string $model, string $default): string
    {
        if (! $model) {
            return $default;
        }
        foreach (self::EXCLUDED_SUBSTRINGS as $bad) {
            if (str_contains(strtolower($model), $bad)) {
                return $default;
            }
        }

        return $model;
    }

    private function pickFirstAvailable(array $availableIds, array $priorities): ?string
    {
        // Pass 1: exact matches first
        foreach ($priorities as $candidate) {
            if (in_array($candidate, $availableIds, true)) {
                return $candidate;
            }
        }
        // Pass 2: versioned prefix matches (e.g. gemini-2.5-flash-001)
        foreach ($priorities as $candidate) {
            foreach ($availableIds as $id) {
                if (str_starts_with($id, $candidate.'-')) {
                    return $id;
                }
            }
        }

        return null;
    }

    private function trackTokenUsage(UserIntegration $integration, int $tokens): void
    {
        $integration->increment('gemini_tokens_month', max(0, $tokens));
    }
}
