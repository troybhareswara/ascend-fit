<?php

namespace Tests\Feature;

use App\Models\User;
use Database\Seeders\AscendExerciseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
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
}
