<?php

use App\Http\Controllers\AdminController;
use App\Http\Controllers\AscendController;
use App\Http\Controllers\AskAscendController;
use App\Http\Controllers\Auth\AuthController;
use App\Http\Controllers\FuelController;
use App\Http\Controllers\OnboardingController;
use App\Http\Controllers\RunController;
use App\Http\Controllers\SettingsController;
use App\Http\Controllers\TodayController;
use App\Http\Controllers\TrainController;
use Illuminate\Support\Facades\Route;

Route::get('/', [AuthController::class, 'home'])->name('home');
Route::view('/privacy', 'privacy')->name('privacy');

// Guest Auth Routes
Route::middleware('guest')->group(function () {
    Route::get('/login', [AuthController::class, 'showLogin'])->name('login');
    Route::get('/auth/google/redirect', [AuthController::class, 'redirectToGoogle'])
        ->middleware('throttle:auth')
        ->name('auth.google');
    Route::get('/auth/google/callback', [AuthController::class, 'handleGoogleCallback'])
        ->middleware('throttle:auth')
        ->name('auth.google.callback');
    Route::post('/auth/email', [AuthController::class, 'loginEmail'])
        ->middleware('throttle:auth')
        ->name('auth.email');
    Route::post('/auth/demo', [AuthController::class, 'demoLogin'])->name('auth.demo');
});

// Authenticated Routes
Route::middleware('auth')->group(function () {
    Route::post('/logout', [AuthController::class, 'logout'])->name('logout');

    // Mandatory Body Profile Onboarding
    Route::get('/onboarding', [OnboardingController::class, 'show'])->name('onboarding.show');
    Route::post('/onboarding', [OnboardingController::class, 'store'])->name('onboarding.store');

    // Main Onboarded App Shell
    Route::middleware('onboarded')->group(function () {
        // Tab 1: Today (Command Center)
        Route::get('/today', [TodayController::class, 'index'])->name('today');
        Route::post('/today/hydration', [TodayController::class, 'quickHydration'])->name('today.hydration');
        Route::post('/today/weight', [TodayController::class, 'quickWeight'])->name('today.weight');
        Route::delete('/today/weight/{weightLog}', [TodayController::class, 'deleteWeight'])->name('today.weight.delete');

        // Tab 2: Train (Gym Tracker + Proof Photos)
        Route::get('/train', [TrainController::class, 'index'])->name('train.index');
        Route::post('/train/exercises', [TrainController::class, 'storeCustomExercise'])->name('train.exercises.store');
        Route::post('/train/exercises/{exercise}/note', [TrainController::class, 'saveExerciseNote'])->name('train.exercises.note');
        Route::get('/train/exercises/{exercise}/progress', [TrainController::class, 'exerciseProgress'])->name('train.exercises.progress');
        Route::post('/train/routines', [TrainController::class, 'storeRoutine'])->name('train.routines.store');
        Route::patch('/train/routines/{routine}', [TrainController::class, 'updateRoutine'])->name('train.routines.update');
        Route::delete('/train/routines/{routine}', [TrainController::class, 'deleteRoutine'])->name('train.routines.delete');
        Route::post('/train/start', [TrainController::class, 'startWorkout'])->name('train.start');
        Route::get('/train/active/{workout}', [TrainController::class, 'active'])->name('train.active');
        Route::post('/train/active/{workout}/sets', [TrainController::class, 'addSet'])->name('train.sets.add');
        Route::patch('/train/active/{workout}/sets/{set}', [TrainController::class, 'updateSet'])->name('train.sets.update');
        Route::delete('/train/active/{workout}/sets/{set}', [TrainController::class, 'deleteSet'])->name('train.sets.delete');
        Route::post('/train/active/{workout}/photos', [TrainController::class, 'uploadPhoto'])
            ->middleware('throttle:uploads')
            ->name('train.photos.upload');
        Route::delete('/train/active/{workout}/photos/{photo}', [TrainController::class, 'deletePhoto'])
            ->name('train.photos.delete');
        Route::post('/train/active/{workout}/finish', [TrainController::class, 'finish'])->name('train.finish');
        Route::post('/train/active/{workout}/cancel', [TrainController::class, 'cancel'])->name('train.cancel.post');
        Route::patch('/train/sessions/{workout}', [TrainController::class, 'updateSession'])->name('train.sessions.update');
        Route::delete('/train/sessions/{workout}', [TrainController::class, 'deleteSession'])->name('train.sessions.delete');
        Route::delete('/train/active/{workout}', [TrainController::class, 'cancel'])->name('train.cancel');

        // Built-in GPS Run Tracker (Free Native Alternative)
        Route::get('/train/run', [RunController::class, 'index'])->name('run.index');
        Route::post('/train/run', [RunController::class, 'store'])->name('run.store');
        Route::delete('/train/run/{run}', [RunController::class, 'destroy'])->name('run.destroy');

        // Tab 3: Fuel (Macros, Full Nutrition & Gemini Snap-to-Macro)
        Route::get('/fuel', [FuelController::class, 'index'])->name('fuel.index');
        Route::post('/fuel/ai-analyze', [FuelController::class, 'aiAnalyze'])
            ->middleware('throttle:ai')
            ->name('fuel.ai.analyze');
        Route::post('/fuel/meals', [FuelController::class, 'storeMeal'])->name('fuel.meals.store');
        Route::delete('/fuel/meals/{meal}', [FuelController::class, 'deleteMeal'])->name('fuel.meals.delete');

        // Tab 4: Ascend (Muscle Map %, Calendar W/M/Y/All, Proof Gallery & Goals)
        Route::get('/ascend', [AscendController::class, 'index'])->name('ascend.index');
        Route::post('/ascend/strength-goals', [AscendController::class, 'storeStrengthGoal'])->name('ascend.goals.store');
        Route::patch('/ascend/strength-goals/{goal}', [AscendController::class, 'updateStrengthGoal'])->name('ascend.goals.update');
        Route::delete('/ascend/strength-goals/{goal}', [AscendController::class, 'deleteStrengthGoal'])->name('ascend.goals.delete');

        // Ask Ascend (Contextual Flash-Lite AI Drawer)
        Route::post('/ai/ask', [AskAscendController::class, 'ask'])
            ->middleware('throttle:ai')
            ->name('ai.ask');
        Route::post('/ai/routines', [AskAscendController::class, 'saveRoutine'])
            ->name('ai.routines.save');

        // Settings (Gemini BYOK Auto-Detect, Training Schedule & Native GPS Run Tracker)
        Route::get('/settings', [SettingsController::class, 'index'])->name('settings.index');
        Route::post('/settings/gemini', [SettingsController::class, 'saveGemini'])
            ->middleware('throttle:ai')
            ->name('settings.gemini');
        Route::post('/settings/schedule', [SettingsController::class, 'saveSchedule'])
            ->name('settings.schedule');
    });

    // Stealth Owner Admin Dashboard (/admin — 404 for non-admins)
    Route::middleware('admin')->prefix('admin')->name('admin.')->group(function () {
        Route::get('/', [AdminController::class, 'index'])->name('index');
        Route::patch('/users/{user}', [AdminController::class, 'updateUser'])->name('users.update');
        Route::post('/users/{user}/suspend', [AdminController::class, 'toggleSuspend'])->name('users.suspend');
        Route::delete('/users/{user}', [AdminController::class, 'destroyUser'])->name('users.destroy');
    });
});
