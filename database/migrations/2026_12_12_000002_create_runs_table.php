<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('runs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('title')->default('Morning Run');
            $table->enum('activity_type', ['run', 'walk', 'cycle', 'trail'])->default('run');
            $table->timestamp('started_at');
            $table->timestamp('finished_at')->nullable();
            $table->decimal('distance_km', 6, 3)->default(0);
            $table->unsignedInteger('duration_seconds')->default(0);
            $table->unsignedInteger('avg_pace_sec_per_km')->default(0);
            $table->unsignedInteger('calories')->default(0);
            $table->unsignedInteger('elevation_gain_m')->default(0);
            $table->json('route_points')->nullable();
            $table->json('splits')->nullable();
            $table->string('photo_path')->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();
            $table->index(['user_id', 'started_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('runs');
    }
};
