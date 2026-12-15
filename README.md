<p align="center">
  <img src="brand-assets/ascend-logo-dark.svg" width="88" height="88" alt="Ascend Apex Arrow Logo" />
</p>

<h1 align="center">A S C E N D</h1>

<p align="center">
  <strong>Train with precision. Fuel with clarity. Track every kilo, macro, route, and milestone.</strong>
</p>

<p align="center">
  <a href="https://ascend.bhareswara.site">Live App</a> •
  <a href="#features">Features</a> •
  <a href="#whats-new-in-v120">v1.2.0 Highlights</a> •
  <a href="#tech-stack">Tech Stack</a> •
  <a href="#local-development">Local Setup</a> •
  <a href="#production-deployment">Deployment</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/version-v1.2.0-FAFAFA?style=flat-square&labelColor=09090B" alt="Version v1.2.0" />
  <img src="https://img.shields.io/badge/Laravel-13-FAFAFA?style=flat-square&labelColor=18181B" alt="Laravel 13" />
  <img src="https://img.shields.io/badge/React-19_%2B_TypeScript-FAFAFA?style=flat-square&labelColor=18181B" alt="React 19 + TypeScript" />
  <img src="https://img.shields.io/badge/Inertia.js-3-FAFAFA?style=flat-square&labelColor=18181B" alt="Inertia.js 3" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-v4-FAFAFA?style=flat-square&labelColor=18181B" alt="Tailwind CSS v4" />
  <img src="https://img.shields.io/badge/Gemini_AI-BYOK-22C55E?style=flat-square&labelColor=0E2618" alt="Gemini AI BYOK" />
  <img src="https://img.shields.io/badge/PWA-Native_Feel-FAFAFA?style=flat-square&labelColor=18181B" alt="PWA Native Feel" />
</p>

---

## Overview

**Ascend** is a mobile-first Progressive Web App (PWA) crafted for progressive-overload gym training, full macro & micronutrient tracking (manual + Google Gemini Vision photo/label/text scanning), outdoor GPS running routes, interactive Front & Back anatomical muscle volume (`%`), per-exercise strength progression (`e1RM`), 7-day nutrition adherence, full-year consistency heatmaps, and custom weekly training schedules.

Designed with an **Obsidian Monochrome + Micro-Accent** visual system (`#09090B` canvas, `#111114` surfaces, `#FAFAFA` foregrounds, `Geist` typography with `tabular-nums`) and tuned Framer Motion physics, Ascend runs with **Bring-Your-Own-Key (BYOK) Google Gemini AI** and **zero recurring third-party API costs**.

---

## What's New in v1.2.0

- **Background-Accurate Persistent Rest Timer** — Upgraded to wall-clock `endAt` persistence in `localStorage` with automatic `visibilitychange` / `focus` / `pageshow` reconciliation and a Web Audio completion chime so rest countdowns stay accurate even when switching apps or locking your phone.
- **Custom Exercises & Persistent Machine Cues** — Create custom exercises on the fly right inside the exercise picker and save persistent machine notes (seat height, pin number, grip width) per exercise in `exercise_notes`, shown automatically during every session.
- **Exercise Strength Progress (`e1RM`) Charts** — Track Estimated 1RM progression, top set (`kg × reps`), all-time best, and session deltas with interactive monochrome SVG charts inside both **Active Workout** and **Ascend Analytics**.
- **7-Day Calorie & Protein Adherence Chart** — Inspect daily calorie and protein target adherence over the last 7 days with a monochrome bar chart and average hit-rate summary in **Ascend**.
- **Visual-First Today Dashboard** — Redesigned `/today` with real-time device-clock greetings (`Good morning / afternoon / evening / night`), compact 7-day week bar, 1-row `Today's Session` strip, live **Front & Back Weekly Muscle Anatomy**, Daily Fuel quick-action deep-links, and 2-column Bento Hydration & Weight cards.
- **1-Tap AI Routine Builder (`✦ Ask Ascend`)** — Ask the AI coach to design a workout split and save generated **Routine Blueprint** cards directly to your routines (`+ Add to My Routines` / `Add All`) mapped to real exercise IDs.
- **Recent Sessions Full Edit & Delete** — Edit completed workouts (name, duration, notes, sets, and proof photos) or delete them with automatic volume & PR recalculation.
- **Start Weight vs Daily Weight Log Separation** — Added dedicated `starting_weight_kg` on `user_profiles` so **Start (Profile)** remains locked to your initial baseline while **Latest Log** and the interactive Ascend body-weight chart track every daily weigh-in.
- **Zero-Popup Native iOS Camera Scan Meal** — Replaced `getUserMedia` live camera preview with a clutter-free native iOS Camera (`Open Camera` / `From Gallery` / `Manual Entry`) capture flow, eliminating repeated camera permission prompts in iOS Home Screen PWAs.
- **Frictionless Gym Logger & Cancel Fix** — Clean empty KG/REPS input placeholders for faster mobile typing, Gallery + Camera proof photo upload, streamlined UI without unnecessary plate calculator clutter, and fixed `404` on cancelling active sessions.
- **Real-Time Performance Pass & Cloudflare CDN** — SQLite WAL pragmas, file-backed sessions/cache (`SESSION_DRIVER=file`, `CACHE_STORE=file`), versioned per-user analytics caching, lazy route code-splitting (`app.js` reduced to `~515 kB`, Leaflet isolated), Inertia v3 prefetch, 0ms Optimistic UI updates, removal of heavy `backdrop-blur` layers, and Cloudflare Free CDN edge caching for `/build/` assets.
- **Geist Typography** — Unified the entire interface and exported `1080×1920` PNG proof cards to a single clean variable font (`Geist`) with `tabular-nums`.

---

## Features

### 1. Auth & Mandatory 3-Step Body Onboarding
- **Google OAuth** (Laravel Socialite) and **Email/Password** authentication.
- Optional **invite-only email whitelist** (`ASCEND_ALLOWED_EMAILS`) cached safely via `config/ascend.php`.
- Directional 3-step **Body Profile Onboarding** using **Mifflin-St Jeor** to compute BMR, TDEE, daily calories, protein/carbs/fat, hydration targets, starting baseline weight, preferred training days, and starter Push / Pull / Legs routines.

### 2. Today Command Center (`/today`)
- Real-time local greeting (`Good morning` / `afternoon` / `evening` / `night`) paired with a compact 7-day consistency bar and active streak badge.
- Compact **Today's Session** bar automatically loaded from your weekly routine schedule with 1-tap `Start` / `Resume` and `Run` shortcuts.
- Embedded **Front & Back Weekly Muscle Anatomy** for instant recovery and volume awareness.
- **Daily Fuel** macro summary (`Calories`, `Protein`, `Carbs`, `Fat`) with deep-links to Scan Meal and Manual Log, plus 2-column Bento **Hydration (`+250 ml`)** and **Daily Weight** quick loggers with 0ms Optimistic UI.

### 3. Train Hub & Progressive-Overload Gym Logger (`/train`)
- Full **Routine CRUD** backed by an **86-exercise seeded library** (Barbell, Dumbbell, Bodyweight, Cable, and 35+ Plate-Loaded / Pin-Loaded Gym Machines) plus **user-created Custom Exercises**, grouped by muscle with sticky headers and equipment filters.
- **Active & Edit Workout Logger** (`/train/active/{workout}`):
  - Empty-placeholder decimal/numeric KG & REPS inputs, previous-session ghost sets, real-time **Estimated 1RM**, automatic **PR detection**, and inline **e1RM Progress Chart** modal per exercise.
  - **Persistent Machine / Exercise Cues** (pin, seat, grip notes saved automatically across sessions).
  - Set types (`Warmup`, `Working`, `Drop`, `Failure`), tactile completion checkmarks, and graceful **Cancel / Discard** confirmation sheet.
  - **Background-Accurate Persistent Rest Timer** with Web Audio chime across tabs and lock screens.
  - **Workout Proof Photos** (Camera or Gallery, up to 4 per session) and **1080×1920 Story Portrait Workout Proof Card PNG** export.
- **Recent Sessions History** with full **Edit** and **Delete** support.

### 4. Native GPS Run Tracker (`/train/run`)
- 100% free built-in alternative to paid running APIs.
- **Ascend Obsidian Google Maps** — custom monochrome street tiles + Dark Hybrid Satellite toggle, `+ / −` zoom, GPS re-center, and isolated stacking context (`isolate z-0`).
- Real-time **Haversine distance**, elapsed timer, live & average pace (`/km`), automatic km splits, elevation gain, and calorie sync to **Fuel** and **Calendar**.
- Includes **Live GPS**, **Desktop Demo Simulator**, **Manual Log**, **Route Inspector**, and **1080×1920 Run Proof Card PNG** export with glowing route trace.

### 5. Fuel & Gemini AI Snap-to-Macro (`/fuel`)
- Animated Date Navigator (`< Date >`) with daily macro bars and **Complete Nutrition Profile**:
  - Fiber, Sugar, Saturated / Unsaturated / Trans Fat, Cholesterol, Sodium, Potassium.
  - Vitamins (`A`, `C`, `D`, `B12`) and Minerals (`Calcium`, `Iron`, `Magnesium`, `Zinc`).
- **Zero-Popup Native iOS Scan Meal** with 4-segment `Breakfast · Lunch · Dinner · Snack` pill selector:
  - **Open Camera** (`capture="environment"`), **From Gallery**, **Nutrition Label Scan**, and **Quick Text Log** with fast `768px` image compression.
  - Editable item-by-item breakdown, portion multiplier (`0.5×` – `2.0×`), 1-tap **Saved Presets**, and optimistic meal deletion.

### 6. Ascend Analytics (`/ascend`)
- **Interactive Front & Back Athletic Muscle Map (`%`)**: calculates effective volume (`Primary 1.0×`, `Secondary 0.5×`) against weekly targets, displays `48h` recovery readiness, and switches smoothly between `Both / Front / Back`.
- **Exercise Strength Progress (`e1RM`) Explorer**: inspect historical Estimated 1RM and top sets for any trained exercise.
- **7-Day Nutrition Adherence**: toggle between **Protein** and **Calorie** daily bar charts against your targets.
- **Multi-Range Workout Calendar**: `Week`, `Month`, **No-Scroll 12-Month Annual Heatmap** (`JAN`–`DEC` with `< 2026 >` directional year stepper), and `All-Time` stats combining gym workouts, GPS runs, and scheduled routines.
- **Body Weight Trend SVG & Daily History** (locked `Start (Profile)` vs `Latest Log` vs `Target`), **Strength Milestones CRUD** (`+2.5 kg` quick increment), and **Proof Photo Gallery**.

### 7. Weekly Schedule, BYOK Gemini AI & `✦ Ask Ascend` (`/settings`)
- **Weekly Routine Schedule (`Mon–Sun`)**: map each weekday to any routine, Quick Workout, or Rest Day with 1-tap saving.
- **Encrypted Per-User Gemini API Key**: 0-token automatic account model detection, defaulting to fast **`gemini-3.5-flash-lite`** with automatic timeout/error fallback.
- **`✦ Ask Ascend` Drawer**: global AI fitness & nutrition coach powered by a compact live snapshot of your macros, muscle gaps, and recent workouts, plus **1-Tap Routine Blueprint saving**.

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Backend** | PHP 8.4+, Laravel 13, Laravel Socialite (Google OAuth), Eloquent ORM |
| **Frontend** | React 19, TypeScript, Inertia.js 3, Tailwind CSS v4, Framer Motion, Lucide Icons |
| **Typography** | `Geist` variable font (Google Fonts) with `tabular-nums` |
| **Maps & Export** | Leaflet + Custom Obsidian Google Maps Tiles, HTML5 Canvas (`1080×1920` PNG Proof Cards) |
| **AI Engine** | Google Gemini REST API (Per-user encrypted BYOK, Vision + Flash-Lite Chat + Routine Blueprints) |
| **Database & Cache** | SQLite (WAL mode) or MySQL / PostgreSQL + File-backed Session & Cache stores |
| **PWA & Edge** | Vite 8, Web App Manifest, Static Service Worker, Cloudflare Free Edge CDN (`/build/` cache rules) |
| **Testing** | PHPUnit 12 Feature Test Suite (11 tests · 189 assertions) + TypeScript (`tsc --noEmit`) |

---

## Project Structure

```text
.
├── app/
│   ├── Http/
│   │   ├── Controllers/
│   │   │   ├── Auth/AuthController.php        # Google OAuth, Email auth, Invite whitelist
│   │   │   ├── OnboardingController.php       # 3-step Body Profile, starting_weight_kg & gym days
│   │   │   ├── TodayController.php            # Visual-First Today dashboard, hydration & daily weight
│   │   │   ├── TrainController.php            # Routines, Custom Exercises, Notes, e1RM, Edit/Cancel Sessions
│   │   │   ├── RunController.php              # Built-in GPS Run Tracker CRUD
│   │   │   ├── FuelController.php             # Meals CRUD, Complete Nutrition, Gemini AI Scan
│   │   │   ├── AscendController.php           # Muscle Map, e1RM, Adherence, Calendar, Weight & Goals
│   │   │   ├── SettingsController.php         # Weekly Routine Schedule + Gemini BYOK
│   │   │   └── AskAscendController.php        # Contextual AI drawer & 1-Tap AI Routine Builder
│   │   └── Middleware/
│   │       ├── EnsureOnboardingCompleted.php  # Enforces body profile completion
│   │       ├── HandleInertiaRequests.php      # Shared auth, profile, integrations & AI snapshot
│   │       └── SecurityHeaders.php            # HSTS, Permissions-Policy (camera/geo), XFO
│   ├── Models/                                # User, UserProfile, Workout, ExerciseNote, MealLog, Run, etc.
│   ├── Providers/AppServiceProvider.php       # SQLite WAL pragmas & HTTPS URL enforcement
│   └── Services/
│       ├── AnalyticsService.php               # Cached Muscle Map %, Adherence, 12-Month Heatmap, Schedule
│       ├── GeminiService.php                  # 0-token model detection, Vision JSON & Routine Blueprints
│       └── NutritionCalculator.php            # Mifflin-St Jeor & starter PPL routine seeder
├── brand-assets/                              # Apex Arrow SVG & PNG brand exports
├── config/ascend.php                          # Cached invite-only email whitelist config
├── database/
│   ├── migrations/                            # Core tables, runs, gym_schedule, starting_weight, exercise_notes
│   └── seeders/AscendExerciseSeeder.php       # 86 exercises (35+ machines & cables)
├── design-system/ascend/MASTER.md             # Obsidian Monochrome design system specification
├── public/
│   ├── icons/                                 # Full-bleed iOS & Android PWA PNG icons
│   ├── manifest.webmanifest                   # Standalone PWA manifest
│   └── sw.js                                  # Static-asset Service Worker
├── resources/
│   ├── css/app.css                            # Tailwind v4 tokens, Geist font, iOS safe-areas & Maps CSS
│   └── js/
│       ├── components/                        # AscendSplash, MuscleMapSvg, ExercisePickerList, ExerciseProgressChart, LiveRunMap, AskAscendDrawer
│       ├── contexts/RestTimerContext.tsx      # Wall-clock persistent background-accurate rest timer
│       ├── layouts/AppLayout.tsx              # Mobile 4-tab bar, desktop sidebar, notch shield
│       ├── lib/                               # motion.ts, http.ts, proofCard.ts, runCard.ts
│       └── Pages/                             # SignIn, Onboarding, Today, Train, Run, Fuel, Ascend, Settings
├── tests/Feature/AscendFlowTest.php           # End-to-end feature & security hardening tests (11 tests)
├── deploy.sh                                  # Automated Hostinger / Linux SSH deployment script
├── DEPLOY.md                                  # Production deployment guide
└── prd.md                                     # Product Requirements Document
```

---

## Local Development

### Prerequisites
- **PHP 8.4+** (`pdo_sqlite` / `pdo_mysql`, `mbstring`, `openssl`, `curl`, `fileinfo`)
- **Composer 2.x**
- **Node.js 20+** & **npm**

### Setup Steps

```bash
# 1. Clone the repository
git clone https://github.com/troybhareswara/ascend-fit.git
cd ascend-fit

# 2. Install backend & frontend dependencies
composer install
npm install

# 3. Configure environment
cp .env.example .env
php artisan key:generate

# 4. Prepare SQLite database, run migrations & seed 86 exercises
touch database/database.sqlite
php artisan migrate
php artisan db:seed --class=AscendExerciseSeeder
php artisan storage:link

# 5. Build frontend assets & start local server
npm run build
php artisan serve
```

Open `http://127.0.0.1:8000`. When `APP_ENV=local`, a **Local Preview · Demo Account** button is available on `/login` with realistic pre-seeded data (automatically disabled with `403` in production).

For hot-reloading frontend assets during development:
```bash
npm run dev
```

---

## Environment Variables

| Variable | Description | Example |
|---|---|---|
| `APP_ENV` | Application environment (`local` or `production`) | `production` |
| `APP_DEBUG` | Detailed error output (`false` in production) | `false` |
| `APP_URL` | Canonical HTTPS URL | `https://ascend.bhareswara.site` |
| `APP_TIMEZONE` | Timezone for daily meal & workout boundaries | `Asia/Makassar` |
| `DB_CONNECTION` | Database driver (`sqlite`, `mysql`, `pgsql`) | `sqlite` |
| `SESSION_DRIVER` | Fast session store (`file` recommended with SQLite) | `file` |
| `CACHE_STORE` | Fast cache store (`file` recommended with SQLite) | `file` |
| `SESSION_LIFETIME` | Session persistence in minutes (`10080` = 7 days) | `10080` |
| `SESSION_SECURE_COOKIE` | Require HTTPS for session cookies (`true` in prod) | `true` |
| `GOOGLE_CLIENT_ID` | Google Cloud OAuth 2.0 Web Client ID | `xxx.apps.googleusercontent.com` |
| `GOOGLE_CLIENT_SECRET` | Google Cloud OAuth 2.0 Client Secret | `GOCSPX-...` |
| `GOOGLE_REDIRECT_URI` | OAuth callback URL | `${APP_URL}/auth/google/callback` |
| `ASCEND_ALLOWED_EMAILS` | Optional comma-separated invite whitelist (empty = open) | `you@gmail.com,friend@gmail.com` |

> **Note:** Google Gemini API keys are **never** stored in `.env`. Each user connects their own Google AI Studio API key in **Settings**, stored encrypted per user in the database.

---

## Production Deployment

Ascend includes an automated SSH deployment script ([deploy.sh](deploy.sh)) and a complete deployment guide ([DEPLOY.md](DEPLOY.md)).

### Quick Deploy via SSH (Hostinger / Linux Server)

1. Point your domain document root (or `public_html` symlink) to `~/ascend/public`.
2. Ensure **PHP 8.4+** and **HTTPS/SSL** are active (HTTPS is required by iOS/Android for Camera, GPS Geolocation, Google OAuth, and PWA installation).
3. *(Recommended)* Proxy your domain through **Cloudflare Free CDN** with a Cache Rule caching `/build/` assets at the edge for 1 month.
4. Clone the repository outside `public_html`, create `.env`, and run:

```bash
cd ~/ascend
bash deploy.sh
```

`deploy.sh` automatically detects PHP 8.4+, pulls `main`, installs production Composer dependencies (`--no-dev --optimize-autoloader`), initializes `database/database.sqlite` if using SQLite, generates `APP_KEY` if missing, runs all migrations & idempotent exercise seeders, links `public/storage`, and caches Laravel config, events, routes, and views.

5. Add your production domain in **Google Cloud Console → Google Auth Platform → Clients**:
   - **Authorized JavaScript origins:** `https://ascend.bhareswara.site`
   - **Authorized redirect URIs:** `https://ascend.bhareswara.site/auth/google/callback`
6. Verify health check at `https://ascend.bhareswara.site/up`.

---

## Verification & Testing

```bash
# TypeScript strict check
npx tsc --noEmit

# Production Vite build
npm run build

# PHPUnit feature & hardening test suite
php artisan test
```

The test suite ([AscendFlowTest.php](tests/Feature/AscendFlowTest.php)) verifies **11 test suites / 189 assertions**, covering:
- Guest redirects & mandatory body onboarding enforcement
- Workout logging, 1RM/PR calculation, routine CRUD, completed-session edit/delete, and graceful workout cancellation
- Custom exercise creation, persistent exercise machine cues (`exercise_notes`), and exercise `e1RM` progression API
- Full nutrition meal logging, saved presets, and 7-day calorie/protein adherence analytics
- Separated Start (Profile) weight vs daily Latest Log weight tracking & Strength Milestones CRUD
- Built-in GPS Run Tracker CRUD & 1-Tap AI Routine Builder (`POST /ai/routines`)
- 86-exercise library seeding (35+ machines), per-day `gym_schedule` mapping, and multi-year annual calendar heatmaps (`2026`–`2028`)
- Production hardening: `/up` health check, security headers, cached `ASCEND_ALLOWED_EMAILS` whitelist, and `403` demo login block outside `local`

---

## Security & Hardening

- **Encrypted Secrets at Rest:** Per-user Gemini API keys use Laravel's `encrypted` model cast and are masked before reaching the client.
- **Reverse Proxy & HTTPS Enforcement:** Trusts reverse proxies (`X-Forwarded-Proto`) and enforces HTTPS URL generation in production.
- **Security Headers:** Sets `X-Frame-Options: SAMEORIGIN`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Strict-Transport-Security` over HTTPS, and `Permissions-Policy: camera=(self), geolocation=(self), microphone=(), payment=(), usb=()`.
- **Rate Limiting:** Dedicated throttles on authentication (`15/min/IP`), Gemini AI endpoints (`20/min/user`), and proof photo uploads (`20/min/user`).
- **Root Safeguard:** Includes a root `.htaccess` guard plus zero-exposure symlink deployment outside `public_html`.

---

## License

Built for personal and friends fitness tracking. Licensed under the [MIT License](https://opensource.org/licenses/MIT).
