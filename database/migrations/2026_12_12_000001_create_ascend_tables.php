<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('google_id')->nullable()->unique()->after('email');
            $table->string('avatar')->nullable()->after('google_id');
            $table->timestamp('onboarding_completed_at')->nullable()->after('remember_token');
        });

        Schema::create('user_profiles', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained()->cascadeOnDelete();
            $table->enum('sex', ['male', 'female'])->default('male');
            $table->unsignedTinyInteger('age')->default(24);
            $table->decimal('height_cm', 5, 1)->default(175.0);
            $table->decimal('current_weight_kg', 5, 1)->default(75.0);
            $table->decimal('target_weight_kg', 5, 1)->nullable();
            $table->decimal('body_fat_pct', 4, 1)->nullable();
            $table->enum('activity_level', ['sedentary', 'light', 'moderate', 'very_active'])->default('moderate');
            $table->unsignedTinyInteger('weekly_gym_days')->default(4);
            $table->enum('goal_mode', ['cut', 'bulk', 'recomp', 'maintain'])->default('cut');
            $table->decimal('weekly_rate_kg', 4, 2)->default(-0.50);
            $table->unsignedInteger('bmr')->default(1750);
            $table->unsignedInteger('tdee')->default(2600);
            $table->unsignedInteger('target_calories')->default(2100);
            $table->unsignedInteger('target_protein_g')->default(175);
            $table->unsignedInteger('target_carbs_g')->default(210);
            $table->unsignedInteger('target_fat_g')->default(62);
            $table->unsignedInteger('target_water_ml')->default(3000);
            $table->json('muscle_volume_targets')->nullable();
            $table->timestamps();
        });

        Schema::create('user_integrations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->unique()->constrained()->cascadeOnDelete();
            $table->text('gemini_api_key')->nullable();
            $table->string('gemini_vision_model')->nullable();
            $table->string('gemini_chat_model')->nullable();
            $table->json('gemini_available_models')->nullable();
            $table->unsignedBigInteger('gemini_tokens_month')->default(0);
            $table->string('strava_athlete_id')->nullable();
            $table->string('strava_athlete_name')->nullable();
            $table->text('strava_access_token')->nullable();
            $table->text('strava_refresh_token')->nullable();
            $table->timestamp('strava_expires_at')->nullable();
            $table->boolean('strava_auto_post_gym')->default(true);
            $table->boolean('strava_sync_cardio')->default(true);
            $table->timestamps();
        });

        Schema::create('exercises', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained()->cascadeOnDelete();
            $table->string('name');
            $table->string('equipment')->default('barbell');
            $table->string('primary_muscle');
            $table->json('secondary_muscles')->nullable();
            $table->timestamps();
        });

        Schema::create('routines', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('name');
            $table->string('muscles_summary')->nullable();
            $table->unsignedSmallInteger('estimated_minutes')->default(50);
            $table->unsignedTinyInteger('sort_order')->default(0);
            $table->timestamps();
        });

        Schema::create('routine_exercises', function (Blueprint $table) {
            $table->id();
            $table->foreignId('routine_id')->constrained()->cascadeOnDelete();
            $table->foreignId('exercise_id')->constrained()->cascadeOnDelete();
            $table->unsignedTinyInteger('target_sets')->default(3);
            $table->string('target_reps')->default('8-10');
            $table->unsignedSmallInteger('rest_seconds')->default(90);
            $table->unsignedTinyInteger('sort_order')->default(0);
            $table->timestamps();
        });

        Schema::create('workouts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('routine_id')->nullable()->constrained()->nullOnDelete();
            $table->string('name');
            $table->timestamp('started_at');
            $table->timestamp('finished_at')->nullable();
            $table->unsignedInteger('duration_seconds')->default(0);
            $table->decimal('total_volume_kg', 10, 1)->default(0);
            $table->unsignedSmallInteger('pr_count')->default(0);
            $table->text('notes')->nullable();
            $table->string('strava_activity_id')->nullable();
            $table->timestamps();
            $table->index(['user_id', 'started_at']);
        });

        Schema::create('workout_sets', function (Blueprint $table) {
            $table->id();
            $table->foreignId('workout_id')->constrained()->cascadeOnDelete();
            $table->foreignId('exercise_id')->constrained()->cascadeOnDelete();
            $table->unsignedTinyInteger('set_number')->default(1);
            $table->enum('set_type', ['warmup', 'working', 'drop', 'failure'])->default('working');
            $table->decimal('weight_kg', 6, 2)->default(0);
            $table->unsignedSmallInteger('reps')->default(0);
            $table->decimal('rpe', 3, 1)->nullable();
            $table->decimal('estimated_1rm', 6, 2)->default(0);
            $table->boolean('is_pr')->default(false);
            $table->boolean('completed')->default(false);
            $table->timestamps();
            $table->index(['workout_id', 'exercise_id']);
        });

        Schema::create('workout_photos', function (Blueprint $table) {
            $table->id();
            $table->foreignId('workout_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('path');
            $table->string('caption')->nullable();
            $table->boolean('is_private')->default(false);
            $table->timestamps();
            $table->index(['user_id', 'created_at']);
        });

        Schema::create('meal_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->date('logged_date');
            $table->enum('meal_slot', ['breakfast', 'lunch', 'dinner', 'snack'])->default('lunch');
            $table->string('title');
            $table->enum('source', ['manual', 'ai_photo', 'ai_label', 'ai_text', 'preset'])->default('manual');
            $table->decimal('portion_multiplier', 4, 2)->default(1.00);
            $table->unsignedInteger('calories')->default(0);
            $table->decimal('protein_g', 6, 1)->default(0);
            $table->decimal('carbs_g', 6, 1)->default(0);
            $table->decimal('fat_g', 6, 1)->default(0);
            $table->json('nutrition_details')->nullable();
            $table->json('items')->nullable();
            $table->string('context_note')->nullable();
            $table->unsignedTinyInteger('ai_confidence')->nullable();
            $table->string('photo_path')->nullable();
            $table->timestamps();
            $table->index(['user_id', 'logged_date']);
        });

        Schema::create('saved_meals', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('title');
            $table->unsignedInteger('calories')->default(0);
            $table->decimal('protein_g', 6, 1)->default(0);
            $table->decimal('carbs_g', 6, 1)->default(0);
            $table->decimal('fat_g', 6, 1)->default(0);
            $table->json('nutrition_details')->nullable();
            $table->json('items')->nullable();
            $table->timestamps();
        });

        Schema::create('hydration_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->date('logged_date');
            $table->unsignedInteger('amount_ml');
            $table->timestamps();
            $table->index(['user_id', 'logged_date']);
        });

        Schema::create('weight_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->date('logged_date');
            $table->decimal('weight_kg', 5, 1);
            $table->decimal('body_fat_pct', 4, 1)->nullable();
            $table->timestamps();
            $table->unique(['user_id', 'logged_date']);
        });

        Schema::create('strength_goals', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('exercise_id')->nullable()->constrained()->nullOnDelete();
            $table->string('exercise_name');
            $table->decimal('current_kg', 6, 1)->default(0);
            $table->decimal('target_kg', 6, 1);
            $table->date('target_date')->nullable();
            $table->timestamps();
        });

        Schema::create('strava_activities', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('strava_id');
            $table->string('name');
            $table->string('sport_type')->default('Run');
            $table->decimal('distance_km', 6, 2)->default(0);
            $table->unsignedInteger('moving_time_sec')->default(0);
            $table->unsignedInteger('calories')->default(0);
            $table->timestamp('started_at');
            $table->timestamps();
            $table->unique(['user_id', 'strava_id']);
            $table->index(['user_id', 'started_at']);
        });

        Schema::create('ai_insights_cache', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->date('insight_date');
            $table->string('message');
            $table->timestamps();
            $table->unique(['user_id', 'insight_date']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('ai_insights_cache');
        Schema::dropIfExists('strava_activities');
        Schema::dropIfExists('strength_goals');
        Schema::dropIfExists('weight_logs');
        Schema::dropIfExists('hydration_logs');
        Schema::dropIfExists('saved_meals');
        Schema::dropIfExists('meal_logs');
        Schema::dropIfExists('workout_photos');
        Schema::dropIfExists('workout_sets');
        Schema::dropIfExists('workouts');
        Schema::dropIfExists('routine_exercises');
        Schema::dropIfExists('routines');
        Schema::dropIfExists('exercises');
        Schema::dropIfExists('user_integrations');
        Schema::dropIfExists('user_profiles');
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['google_id', 'avatar', 'onboarding_completed_at']);
        });
    }
};
