<?php

namespace Tests\Feature;

use App\Models\Exercise;
use App\Models\User;
use App\Models\UserIntegration;
use App\Models\UserProfile;
use Database\Seeders\AscendExerciseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class AscendFlowTest extends TestCase
{
    use RefreshDatabase;

    public function test_guest_is_redirected_to_login(): void
    {
        $this->get('/today')->assertRedirect('/login');
        $this->get('/login')->assertOk();
    }

    public function test_user_must_complete_body_onboarding_before_entering_app(): void
    {
        $this->seed(AscendExerciseSeeder::class);

        $user = User::factory()->create(['onboarding_completed_at' => null]);

        $this->actingAs($user)
            ->get('/today')
            ->assertRedirect('/onboarding');

        $this->actingAs($user)
            ->post('/onboarding', [
                'sex' => 'male',
                'age' => 24,
                'height_cm' => 176,
                'current_weight_kg' => 78.4,
                'target_weight_kg' => 74.0,
                'activity_level' => 'moderate',
                'weekly_gym_days' => 5,
                'goal_mode' => 'cut',
            ])
            ->assertRedirect('/today');

        $user->refresh();
        $this->assertNotNull($user->onboarding_completed_at);
        $this->assertNotNull($user->profile);
        $this->assertGreaterThan(1500, $user->profile->target_calories);
        $this->assertEquals(3, $user->routines()->count());
        $this->assertEquals(1, $user->weightLogs()->count());

        $this->actingAs($user)->get('/today')->assertOk();
        $this->actingAs($user)->get('/train')->assertOk();
        $this->actingAs($user)->get('/fuel')->assertOk();
        $this->actingAs($user)->get('/ascend')->assertOk();
        $this->actingAs($user)->get('/settings')->assertOk();
    }

    public function test_user_can_log_workout_sets_and_meals(): void
    {
        $this->seed(AscendExerciseSeeder::class);

        $user = User::factory()->create(['onboarding_completed_at' => null]);

        $this->actingAs($user)->post('/onboarding', [
            'sex' => 'male',
            'age' => 24,
            'height_cm' => 176,
            'current_weight_kg' => 78,
            'activity_level' => 'moderate',
            'weekly_gym_days' => 4,
            'goal_mode' => 'cut',
        ]);

        $routine = $user->routines()->first();
        $startRes = $this->actingAs($user)->post('/train/start', ['routine_id' => $routine->id]);
        $startRes->assertRedirect();

        $workout = $user->workouts()->first();
        $firstSet = $workout->sets()->first();

        $this->actingAs($user)
            ->patchJson("/train/active/{$workout->id}/sets/{$firstSet->id}", [
                'weight_kg' => 82.5,
                'reps' => 8,
                'completed' => true,
            ])
            ->assertOk()
            ->assertJsonPath('completed', true);

        $this->actingAs($user)
            ->post("/train/active/{$workout->id}/finish")
            ->assertRedirect('/train');

        $workout->refresh();
        $this->assertNotNull($workout->finished_at);
        $this->assertEquals(660.0, $workout->total_volume_kg);

        // Log a meal with full nutrition details
        $this->actingAs($user)
            ->post('/fuel/meals', [
                'meal_slot' => 'lunch',
                'title' => 'Dada Ayam & Nasi',
                'source' => 'ai_photo',
                'calories' => 642,
                'protein_g' => 56,
                'carbs_g' => 64,
                'fat_g' => 14,
                'nutrition_details' => ['fiber_g' => 5.4, 'sodium_mg' => 520, 'vitamin_c_pct' => 64],
                'save_as_preset' => true,
            ])
            ->assertRedirect();

        $this->assertEquals(1, $user->mealLogs()->count());
        $this->assertEquals(1, $user->savedMeals()->count());

        // Start a quick workout and cancel/discard it
        $this->actingAs($user)->post('/train/start', ['name' => 'Quick Workout'])->assertRedirect();
        $quickWorkout = $user->workouts()->whereNull('finished_at')->first();
        $this->assertNotNull($quickWorkout);

        $this->actingAs($user)
            ->delete("/train/active/{$quickWorkout->id}")
            ->assertRedirect('/train');

        $this->assertNull($user->workouts()->find($quickWorkout->id));

        // Edit & delete routine + create, increment, and delete strength goal
        $exIds = $routine->exercises()->pluck('exercise_id')->all();
        $this->actingAs($user)
            ->patch("/train/routines/{$routine->id}", [
                'name' => 'Push Day Updated',
                'muscles_summary' => 'Chest & Shoulders',
                'exercise_ids' => $exIds,
            ])
            ->assertRedirect();
        $this->assertEquals('Push Day Updated', $routine->fresh()->name);

        $this->actingAs($user)
            ->delete("/train/routines/{$routine->id}")
            ->assertRedirect();
        $this->assertNull($user->routines()->find($routine->id));

        $this->actingAs($user)
            ->post('/ascend/strength-goals', [
                'exercise_name' => 'Bench Press',
                'current_kg' => 90,
                'target_kg' => 100,
            ])
            ->assertRedirect();

        $goal = $user->strengthGoals()->first();
        $this->actingAs($user)
            ->patch("/ascend/strength-goals/{$goal->id}", ['current_kg' => 92.5])
            ->assertRedirect();
        $this->assertEquals(92.5, $goal->fresh()->current_kg);

        $this->actingAs($user)
            ->delete("/ascend/strength-goals/{$goal->id}")
            ->assertRedirect();
        $this->assertEquals(0, $user->strengthGoals()->count());

        // Built-in GPS Run Tracker
        $this->actingAs($user)->get('/train/run')->assertOk();
        $this->actingAs($user)
            ->post('/train/run', [
                'title' => 'Morning Tempo Run',
                'activity_type' => 'run',
                'distance_km' => 5.2,
                'duration_seconds' => 1620,
                'elevation_gain_m' => 24,
                'route_points' => [
                    ['lat' => -6.2185, 'lng' => 106.8025],
                    ['lat' => -6.2195, 'lng' => 106.8045],
                ],
                'splits' => [['km' => 1, 'pace_sec' => 310]],
            ])
            ->assertRedirect('/train/run');

        $run = $user->runs()->first();
        $this->assertNotNull($run);
        $this->assertEquals(5.2, $run->distance_km);
        $this->assertGreaterThan(300, $run->calories);

        $this->actingAs($user)
            ->delete("/train/run/{$run->id}")
            ->assertRedirect();
        $this->assertEquals(0, $user->runs()->count());
    }

    public function test_production_hardening_headers_health_and_whitelist(): void
    {
        // Health endpoint
        $this->get('/up')->assertOk();

        // Security headers on web responses
        $response = $this->get('/login');
        $response->assertOk();
        $response->assertHeader('X-Frame-Options', 'SAMEORIGIN');
        $response->assertHeader('X-Content-Type-Options', 'nosniff');
        $response->assertHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
        $response->assertHeader('Permissions-Policy', 'camera=(self), geolocation=(self), microphone=(), payment=(), usb=()');

        // Invite-only email whitelist via cached config('ascend.allowed_emails')
        config(['ascend.allowed_emails' => ['allowed@bhareswara.site']]);

        $this->post('/auth/email', [
            'email' => 'stranger@example.com',
            'password' => 'secret123',
            'mode' => 'register',
        ])->assertSessionHasErrors('email');

        $this->post('/auth/email', [
            'email' => 'allowed@bhareswara.site',
            'password' => 'secret123',
            'name' => 'Allowed Friend',
            'mode' => 'register',
        ])->assertRedirect('/onboarding');

        // Demo login must be blocked outside local environment (testing env != local)
        $this->post('/logout');
        $this->post('/auth/demo')->assertForbidden();
    }

    public function test_custom_gym_days_schedule_full_year_heatmap_and_machine_exercises(): void
    {
        $this->seed(AscendExerciseSeeder::class);
        $this->assertGreaterThanOrEqual(80, \App\Models\Exercise::count());
        $this->assertGreaterThanOrEqual(30, \App\Models\Exercise::where('equipment', 'machine')->count());

        $user = User::factory()->create(['onboarding_completed_at' => null]);

        $this->actingAs($user)->post('/onboarding', [
            'sex' => 'male',
            'age' => 24,
            'height_cm' => 176,
            'current_weight_kg' => 78,
            'activity_level' => 'moderate',
            'gym_days' => [1, 3, 5],
            'goal_mode' => 'cut',
        ])->assertRedirect('/today');

        $user->refresh();
        $this->assertEquals([1, 3, 5], $user->profile->gym_days);
        $this->assertEquals(3, $user->profile->weekly_gym_days);

        // Update preferred gym days in Settings
        $this->actingAs($user)
            ->post('/settings/schedule', ['gym_days' => [2, 4, 6, 7]])
            ->assertRedirect();

        $user->refresh();
        $this->assertEquals([2, 4, 6, 7], $user->profile->gym_days);
        $this->assertEquals(4, $user->profile->weekly_gym_days);

        // Assign specific routines per weekday (Mon-Sun)
        $routines = $user->routines()->pluck('id')->all();
        $this->actingAs($user)
            ->post('/settings/schedule', [
                'gym_schedule' => [
                    '1' => (string) $routines[0],
                    '2' => 'rest',
                    '3' => (string) $routines[1],
                    '4' => 'rest',
                    '5' => (string) $routines[2],
                    '6' => 'quick',
                    '7' => 'rest',
                ],
            ])
            ->assertRedirect();

        $user->refresh();
        $this->assertEquals([1, 3, 5, 6], $user->profile->gym_days);
        $this->assertEquals($routines[0], $user->profile->gym_schedule['1']);
        $this->assertEquals('quick', $user->profile->gym_schedule['6']);
        $this->assertNull($user->profile->gym_schedule['2']);
        $this->actingAs($user)->get('/today')->assertOk();
        $this->actingAs($user)->get('/settings')->assertOk();

        // Full-year calendar heatmap for 2026, 2027, 2028
        $this->actingAs($user)->get('/ascend?tab=calendar&year=2026')->assertOk();
        $this->actingAs($user)->get('/ascend?tab=calendar&year=2027')->assertOk();
        $this->actingAs($user)->get('/ascend?tab=calendar&year=2028')->assertOk();
    }

    public function test_completed_session_can_be_edited_and_deleted(): void
    {
        $this->seed(AscendExerciseSeeder::class);
        $user = User::factory()->create(['onboarding_completed_at' => null]);

        $this->actingAs($user)->post('/onboarding', [
            'sex' => 'male',
            'age' => 25,
            'height_cm' => 175,
            'current_weight_kg' => 75,
            'activity_level' => 'moderate',
            'weekly_gym_days' => 4,
            'goal_mode' => 'cut',
        ])->assertRedirect('/today');

        $routine = $user->routines()->first();
        $this->actingAs($user)->post('/train/start', ['routine_id' => $routine->id])->assertRedirect();

        $workout = $user->workouts()->latest('id')->first();
        $firstSet = $workout->sets()->first();

        // Log 1 completed set and finish the session
        $this->actingAs($user)->patchJson("/train/active/{$workout->id}/sets/{$firstSet->id}", [
            'weight_kg' => 60,
            'reps' => 10,
            'completed' => true,
        ])->assertOk();

        $this->actingAs($user)->post("/train/active/{$workout->id}/finish")
            ->assertRedirect('/train');

        $workout->refresh();
        $this->assertNotNull($workout->finished_at);
        $this->assertEquals(600.0, (float) $workout->total_volume_kg);

        // Open completed session in editor & modify set weight -> volume recalculates automatically
        $this->actingAs($user)->get("/train/active/{$workout->id}")->assertOk();
        $this->actingAs($user)->patchJson("/train/active/{$workout->id}/sets/{$firstSet->id}", [
            'weight_kg' => 80,
            'reps' => 10,
            'completed' => true,
        ])->assertOk();

        // Update session name, duration, and notes
        $this->actingAs($user)->patch("/train/sessions/{$workout->id}", [
            'name' => 'Push Hypertrophy Edited',
            'duration_minutes' => 55,
            'notes' => 'Felt strong on incline press',
        ])->assertRedirect('/train');

        $workout->refresh();
        $this->assertEquals('Push Hypertrophy Edited', $workout->name);
        $this->assertEquals(3300, $workout->duration_seconds);
        $this->assertEquals(800.0, (float) $workout->total_volume_kg);
        $this->assertEquals('Felt strong on incline press', $workout->notes);

        // Delete the completed session
        $this->actingAs($user)->delete("/train/sessions/{$workout->id}")
            ->assertRedirect('/train');

        $this->assertDatabaseMissing('workouts', ['id' => $workout->id]);
        $this->assertDatabaseMissing('workout_sets', ['id' => $firstSet->id]);
    }

    public function test_ask_ascend_generates_and_saves_routine_to_my_routines(): void
    {
        $this->seed(AscendExerciseSeeder::class);
        $user = User::factory()->create(['onboarding_completed_at' => null]);

        $this->actingAs($user)->post('/onboarding', [
            'sex' => 'male',
            'age' => 25,
            'height_cm' => 176,
            'current_weight_kg' => 76,
            'activity_level' => 'moderate',
            'weekly_gym_days' => 4,
            'goal_mode' => 'bulk',
        ])->assertRedirect('/today');

        $user->refresh();
        $user->integration->update([
            'gemini_api_key' => 'test-gemini-key-placeholder',
            'gemini_chat_model' => 'gemini-3.5-flash-lite',
        ]);

        $chestPress = Exercise::where('name', 'Chest Press Machine')->firstOrFail();
        $latRaise = Exercise::where('name', 'Lateral Raise Machine')->firstOrFail();

        Http::fake([
            'generativelanguage.googleapis.com/*' => Http::response([
                'candidates' => [[
                    'content' => [
                        'parts' => [[
                            'text' => json_encode([
                                'reply' => 'Here is a machine-focused Push routine tailored for your hypertrophy goal.',
                                'cards' => [[
                                    'tag' => '01 · SPLIT NOTE',
                                    'tone' => 'success',
                                    'body' => 'Keep 90s rest between working sets.',
                                    'action_label' => null,
                                ]],
                                'routines' => [[
                                    'name' => 'AI Machine Push',
                                    'muscles_summary' => 'Chest · Side Delts · Triceps',
                                    'estimated_minutes' => 45,
                                    'exercises' => [
                                        [
                                            'exercise_id' => $chestPress->id,
                                            'name' => $chestPress->name,
                                            'target_sets' => 4,
                                            'target_reps' => '8-10',
                                            'rest_seconds' => 120,
                                        ],
                                        [
                                            // Also verify fuzzy name resolution when ID is missing
                                            'name' => 'Lateral Raise Machine',
                                            'target_sets' => 3,
                                            'target_reps' => '12-15',
                                            'rest_seconds' => 60,
                                        ],
                                    ],
                                ]],
                            ]),
                        ]],
                    ],
                ]],
                'usageMetadata' => ['totalTokenCount' => 420],
            ], 200),
        ]);

        $askResp = $this->actingAs($user)->postJson('/ai/ask', [
            'question' => 'Buatkan saya routine push khusus machine',
        ])->assertOk();

        $askResp->assertJsonPath('routines.0.name', 'AI Machine Push')
            ->assertJsonPath('routines.0.exercises.0.exercise_id', $chestPress->id)
            ->assertJsonPath('routines.0.exercises.1.exercise_id', $latRaise->id);

        $suggestedRoutine = $askResp->json('routines.0');

        // 1-tap save to My Routines
        $saveResp = $this->actingAs($user)->postJson('/ai/routines', $suggestedRoutine)
            ->assertCreated()
            ->assertJsonPath('routine.name', 'AI Machine Push')
            ->assertJsonPath('routine.exercises_count', 2);

        $routineId = $saveResp->json('routine.id');
        $this->assertDatabaseHas('routines', [
            'id' => $routineId,
            'user_id' => $user->id,
            'name' => 'AI Machine Push',
            'estimated_minutes' => 45,
        ]);
        $this->assertDatabaseHas('routine_exercises', [
            'routine_id' => $routineId,
            'exercise_id' => $chestPress->id,
            'target_sets' => 4,
            'target_reps' => '8-10',
            'rest_seconds' => 120,
        ]);
        $this->assertDatabaseHas('routine_exercises', [
            'routine_id' => $routineId,
            'exercise_id' => $latRaise->id,
            'target_sets' => 3,
            'target_reps' => '12-15',
            'rest_seconds' => 60,
        ]);
    }

    public function test_daily_weight_logs_preserve_profile_baseline_and_render_chronological_trend(): void
    {
        $this->seed(AscendExerciseSeeder::class);
        $user = User::factory()->create(['onboarding_completed_at' => null]);

        // Registration sets profile baseline weight = 80 kg
        $this->actingAs($user)->post('/onboarding', [
            'sex' => 'male',
            'age' => 25,
            'height_cm' => 176,
            'current_weight_kg' => 80,
            'target_weight_kg' => 74,
            'activity_level' => 'moderate',
            'weekly_gym_days' => 4,
            'goal_mode' => 'cut',
        ])->assertRedirect('/today');

        // Log daily weights for 2 days ago, yesterday, and today
        $twoDaysAgo = now()->subDays(2)->toDateString();
        $yesterday = now()->subDay()->toDateString();
        $today = now()->toDateString();

        $this->actingAs($user)->post('/today/weight', [
            'weight_kg' => 79.4,
            'logged_date' => $twoDaysAgo,
        ])->assertRedirect();

        $this->actingAs($user)->post('/today/weight', [
            'weight_kg' => 78.9,
            'logged_date' => $yesterday,
        ])->assertRedirect();

        $this->actingAs($user)->post('/today/weight', [
            'weight_kg' => 78.5,
            'logged_date' => $today,
        ])->assertRedirect();

        // Starting profile weight must remain untouched (80 kg) while current & latest daily log track 78.5 kg
        $user->refresh();
        $this->assertEquals(80.0, (float) $user->profile->starting_weight_kg);
        $this->assertEquals(78.5, (float) $user->profile->current_weight_kg);

        // Today dashboard must report latest logged weight (78.5 kg), NOT oldest day's weight
        $this->actingAs($user)->get('/today')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('weight.current', 78.5)
                ->where('weight.profile_baseline', 80)
                ->where('weight.today_logged', true)
                ->where('weight.delta_start', -1.5)
            );

        // Ascend Goals tab must return chronological daily logs ending with today's 78.5 kg
        $this->actingAs($user)->get('/ascend?tab=goals')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->has('weightLogs', 3)
                ->where('weightLogs.0.weight_kg', 79.4)
                ->where('weightLogs.1.weight_kg', 78.9)
                ->where('weightLogs.2.weight_kg', 78.5)
            );

        // Delete a single daily weight entry
        $logToDelete = $user->weightLogs()->whereDate('logged_date', $yesterday)->firstOrFail();
        $this->actingAs($user)->delete("/today/weight/{$logToDelete->id}")
            ->assertRedirect();

        $this->assertDatabaseMissing('weight_logs', ['id' => $logToDelete->id]);
    }

    public function test_custom_exercise_notes_1rm_progress_and_nutrition_adherence(): void
    {
        $this->seed(AscendExerciseSeeder::class);
        $user = User::factory()->create(['onboarding_completed_at' => null]);

        $this->actingAs($user)->post('/onboarding', [
            'sex' => 'male',
            'age' => 24,
            'height_cm' => 176,
            'current_weight_kg' => 76,
            'target_weight_kg' => 72,
            'activity_level' => 'moderate',
            'weekly_gym_days' => 4,
            'goal_mode' => 'cut',
        ])->assertRedirect('/today');

        // 1. Create custom machine exercise
        $exResp = $this->actingAs($user)->postJson('/train/exercises', [
            'name' => 'Plate-Loaded Iso Chest Press',
            'equipment' => 'machine',
            'primary_muscle' => 'chest',
        ])->assertCreated();

        $customExId = $exResp->json('id');
        $this->assertDatabaseHas('exercises', [
            'id' => $customExId,
            'user_id' => $user->id,
            'name' => 'Plate-Loaded Iso Chest Press',
        ]);

        // 2. Save persistent pin/seat note for the custom exercise
        $this->actingAs($user)->postJson("/train/exercises/{$customExId}/note", [
            'note' => 'Seat pin #4 · Neutral grip',
        ])->assertOk()->assertJsonPath('note', 'Seat pin #4 · Neutral grip');

        $this->assertDatabaseHas('exercise_notes', [
            'user_id' => $user->id,
            'exercise_id' => $customExId,
            'note' => 'Seat pin #4 · Neutral grip',
        ]);

        // 3. Log a completed workout with working sets for the custom exercise
        $this->actingAs($user)->post('/train/start', ['name' => 'Upper Strength'])->assertRedirect();
        $workout = $user->workouts()->latest('id')->firstOrFail();

        $setResp = $this->actingAs($user)->postJson("/train/active/{$workout->id}/sets", [
            'exercise_id' => $customExId,
        ])->assertOk();
        $setId = $setResp->json('id');

        $this->actingAs($user)->patchJson("/train/active/{$workout->id}/sets/{$setId}", [
            'weight_kg' => 80,
            'reps' => 8,
            'completed' => true,
        ])->assertOk();

        $this->actingAs($user)->post("/train/active/{$workout->id}/finish")->assertRedirect('/train');

        // 4. Verify Exercise 1RM Progress API returns computed 1RM (80 * (1 + 8/30) = 101.3)
        $this->actingAs($user)->getJson("/train/exercises/{$customExId}/progress")
            ->assertOk()
            ->assertJsonPath('total_sessions', 1)
            ->assertJsonPath('all_time_1rm', 101.3)
            ->assertJsonPath('best_set_label', '80 kg × 8');

        // 5. Log meal & verify Ascend Goals returns 7-day nutritionAdherence + trainedExercises
        $this->actingAs($user)->post('/fuel/meals', [
            'meal_slot' => 'lunch',
            'title' => 'Grilled Chicken Bowl',
            'source' => 'manual',
            'calories' => 650,
            'protein_g' => 55,
            'carbs_g' => 60,
            'fat_g' => 15,
        ])->assertRedirect();

        $this->actingAs($user)->get('/ascend?tab=goals')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->has('nutritionAdherence.days', 7)
                ->where('nutritionAdherence.avg_calories', 650)
                ->where('trainedExercises.0.id', $customExId)
            );
    }

    public function test_public_privacy_policy_page_is_accessible(): void
    {
        $this->get('/privacy')
            ->assertOk()
            ->assertSee('Privacy Policy')
            ->assertSee('Google OAuth 2.0')
            ->assertSee('ascend.bhareswara.site');
    }

    public function test_admin_dashboard_access_user_management_suspend_and_ai_telemetry(): void
    {
        config(['ascend.admin_emails' => ['troybhareswara@gmail.com']]);

        $admin = User::factory()->create([
            'name' => 'Troy Admin',
            'email' => 'troybhareswara@gmail.com',
            'onboarding_completed_at' => now(),
        ]);

        $member = User::factory()->create([
            'name' => 'Friend Athlete',
            'email' => 'friend@example.com',
            'onboarding_completed_at' => now(),
        ]);

        UserProfile::create([
            'user_id' => $member->id,
            'sex' => 'male',
            'age' => 24,
            'height_cm' => 175,
            'starting_weight_kg' => 75.0,
            'current_weight_kg' => 75.0,
            'activity_level' => 'moderate',
            'weekly_gym_days' => 4,
            'goal_mode' => 'cut',
            'weekly_rate_kg' => -0.5,
            'bmr' => 1720,
            'tdee' => 2550,
            'target_calories' => 2100,
            'target_protein_g' => 170,
            'target_carbs_g' => 200,
            'target_fat_g' => 65,
            'target_water_ml' => 2800,
        ]);

        UserIntegration::create([
            'user_id' => $member->id,
            'gemini_api_key' => 'test-gemini-key-placeholder',
            'gemini_chat_model' => 'gemini-3.5-flash-lite',
        ]);

        // 1. Stealth 404 for non-admin users
        $this->actingAs($member)->get('/admin')->assertNotFound();

        // 2. Simulate an Ask Ascend AI call and verify real-time AiUsageLog recording
        Http::fake([
            'generativelanguage.googleapis.com/*' => Http::response([
                'candidates' => [[
                    'content' => [
                        'parts' => [[
                            'text' => json_encode([
                                'reply' => 'Hit 170g protein today.',
                                'cards' => [],
                                'routines' => [],
                            ]),
                        ]],
                    ],
                ]],
                'usageMetadata' => [
                    'promptTokenCount' => 180,
                    'candidatesTokenCount' => 45,
                    'totalTokenCount' => 225,
                ],
            ], 200),
        ]);

        $this->actingAs($member)
            ->postJson('/ai/ask', ['question' => 'How much protein today?'])
            ->assertOk();

        $this->assertDatabaseHas('ai_usage_logs', [
            'user_id' => $member->id,
            'feature' => 'ask_ascend',
            'prompt_tokens' => 180,
            'output_tokens' => 45,
            'total_tokens' => 225,
            'status' => 'success',
        ]);

        // 3. Admin loads /admin with full KPI, AI telemetry & user list
        $this->actingAs($admin)->get('/admin')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Admin/Index')
                ->where('overview.total_users', 2)
                ->where('overview.ai_requests_today', 1)
                ->where('overview.ai_tokens_today', 225)
                ->has('aiTelemetry.daily_7d', 7)
                ->has('users', 2)
                ->has('systemHealth.db_driver')
            );

        // 4. Admin edits member account + disconnects Gemini key
        $this->actingAs($admin)
            ->patch("/admin/users/{$member->id}", [
                'name' => 'Friend Renamed',
                'email' => 'friend.updated@example.com',
                'goal_mode' => 'bulk',
                'target_calories' => 2800,
                'target_protein_g' => 180,
                'weekly_gym_days' => 5,
                'disconnect_gemini' => true,
            ])
            ->assertRedirect();

        $member->refresh();
        $this->assertSame('Friend Renamed', $member->name);
        $this->assertSame('friend.updated@example.com', $member->email);
        $this->assertSame('bulk', $member->profile->goal_mode);
        $this->assertNull($member->integration->fresh()->gemini_api_key);

        // 4b. Admin assigns a dedicated Gemini API key directly to the member
        $this->actingAs($admin)
            ->patch("/admin/users/{$member->id}", [
                'name' => 'Friend Renamed',
                'email' => 'friend.updated@example.com',
                'gemini_api_key' => 'friend-assigned-gemini-key-placeholder',
            ])
            ->assertRedirect();

        $this->assertSame('friend-assigned-gemini-key-placeholder', $member->integration->fresh()->gemini_api_key);

        // 4c. Admin copies their own Gemini API key to the member server-side
        UserIntegration::create([
            'user_id' => $admin->id,
            'gemini_api_key' => 'admin-master-gemini-key-placeholder',
            'gemini_vision_model' => 'gemini-3.5-flash-lite',
            'gemini_chat_model' => 'gemini-3.5-flash-lite',
        ]);

        $this->actingAs($admin)
            ->patch("/admin/users/{$member->id}", [
                'name' => 'Friend Renamed',
                'email' => 'friend.updated@example.com',
                'copy_admin_gemini_key' => true,
            ])
            ->assertRedirect();

        $this->assertSame('admin-master-gemini-key-placeholder', $member->integration->fresh()->gemini_api_key);

        // 5. Admin suspends member -> member is immediately kicked out on next request
        $this->actingAs($admin)
            ->post("/admin/users/{$member->id}/suspend", ['reason' => 'Testing block'])
            ->assertRedirect();

        $this->assertTrue($member->fresh()->isSuspended());

        $this->actingAs($member->fresh())
            ->get('/today')
            ->assertRedirect('/login');
        $this->assertGuest();

        // 6. Admin cannot suspend or delete themselves
        $this->actingAs($admin)
            ->post("/admin/users/{$admin->id}/suspend")
            ->assertSessionHas('error');
        $this->assertFalse($admin->fresh()->isSuspended());

        $this->actingAs($admin)
            ->delete("/admin/users/{$admin->id}")
            ->assertSessionHas('error');
        $this->assertDatabaseHas('users', ['id' => $admin->id]);

        // 7. Admin permanently deletes member
        $this->actingAs($admin)
            ->delete("/admin/users/{$member->id}")
            ->assertRedirect();
        $this->assertDatabaseMissing('users', ['id' => $member->id]);
    }

    public function test_gemini_vision_auto_fallback_chain_and_ask_ascend_routing(): void
    {
        $user = User::factory()->create([
            'onboarding_completed_at' => now(),
        ]);

        UserProfile::create([
            'user_id' => $user->id,
            'sex' => 'male',
            'age' => 25,
            'height_cm' => 176,
            'starting_weight_kg' => 78.0,
            'current_weight_kg' => 78.0,
            'activity_level' => 'moderate',
            'weekly_gym_days' => 4,
            'goal_mode' => 'cut',
            'weekly_rate_kg' => -0.5,
            'bmr' => 1750,
            'tdee' => 2600,
            'target_calories' => 2100,
            'target_protein_g' => 175,
            'target_carbs_g' => 200,
            'target_fat_g' => 65,
            'target_water_ml' => 2800,
        ]);

        UserIntegration::create([
            'user_id' => $user->id,
            'gemini_api_key' => 'test-fallback-key-placeholder',
            'gemini_vision_model' => 'gemini-3.8-flash',
            'gemini_chat_model' => 'gemini-3.1-flash-lite',
        ]);

        // Simulate 429 rate limit on 3.8 Flash and 3.6 Flash -> succeeds on 3.5 Flash Lite!
        Http::fake([
            'generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent*' => Http::response(
                ['error' => ['message' => 'Quota exceeded for gemini-3.8-flash']],
                429
            ),
            'generativelanguage.googleapis.com/v1beta/models/gemini-3.6-flash:generateContent*' => Http::response(
                ['error' => ['message' => 'Quota exceeded for gemini-3.6-flash']],
                429
            ),
            'generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent*' => Http::response([
                'candidates' => [[
                    'content' => [
                        'parts' => [[
                            'text' => json_encode([
                                'title' => 'Grilled Chicken & Rice',
                                'confidence' => 92,
                                'hidden_ingredients_note' => '',
                                'calories' => 540,
                                'protein_g' => 48,
                                'carbs_g' => 55,
                                'fat_g' => 12,
                                'nutrition_details' => [],
                                'items' => [],
                            ]),
                        ]],
                    ],
                ]],
                'usageMetadata' => ['promptTokenCount' => 300, 'candidatesTokenCount' => 120, 'totalTokenCount' => 420],
            ], 200),
            'generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent*' => Http::response([
                'candidates' => [[
                    'content' => [
                        'parts' => [[
                            'text' => json_encode([
                                'reply' => 'Focus on hitting 175g protein.',
                                'cards' => [],
                                'routines' => [],
                            ]),
                        ]],
                    ],
                ]],
                'usageMetadata' => ['promptTokenCount' => 160, 'candidatesTokenCount' => 40, 'totalTokenCount' => 200],
            ], 200),
        ]);

        $tinyPngBase64 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

        $this->actingAs($user)
            ->postJson('/fuel/ai-analyze', [
                'mode' => 'photo',
                'image_base64' => $tinyPngBase64,
            ])
            ->assertOk()
            ->assertJsonPath('result.title', 'Grilled Chicken & Rice');

        // Verify fallback succeeded on gemini-3.5-flash-lite and was logged accurately
        $this->assertDatabaseHas('ai_usage_logs', [
            'user_id' => $user->id,
            'feature' => 'meal_photo',
            'model' => 'gemini-3.5-flash-lite',
            'total_tokens' => 420,
            'status' => 'success',
        ]);

        // Verify Ask Ascend uses gemini-3.1-flash-lite strictly
        $this->actingAs($user)
            ->postJson('/ai/ask', ['question' => 'Protein target check?'])
            ->assertOk()
            ->assertJsonPath('model', 'gemini-3.1-flash-lite');

        $this->assertDatabaseHas('ai_usage_logs', [
            'user_id' => $user->id,
            'feature' => 'ask_ascend',
            'model' => 'gemini-3.1-flash-lite',
            'total_tokens' => 200,
            'status' => 'success',
        ]);
    }
}
