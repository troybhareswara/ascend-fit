<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('user_profiles', function (Blueprint $table) {
            $table->decimal('starting_weight_kg', 5, 1)->nullable()->after('height_cm');
        });

        // Backfill existing profiles with their earliest logged weight (or current_weight_kg)
        $profiles = DB::table('user_profiles')->select('id', 'user_id', 'current_weight_kg')->get();
        foreach ($profiles as $p) {
            $firstLogWeight = DB::table('weight_logs')
                ->where('user_id', $p->user_id)
                ->orderBy('logged_date', 'asc')
                ->orderBy('id', 'asc')
                ->value('weight_kg');

            DB::table('user_profiles')
                ->where('id', $p->id)
                ->update([
                    'starting_weight_kg' => $firstLogWeight !== null ? $firstLogWeight : $p->current_weight_kg,
                ]);
        }
    }

    public function down(): void
    {
        Schema::table('user_profiles', function (Blueprint $table) {
            $table->dropColumn('starting_weight_kg');
        });
    }
};
