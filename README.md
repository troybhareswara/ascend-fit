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
  <a href="#whats-new-in-v111">v1.1.1 Highlights</a> •
  <a href="#tech-stack">Tech Stack</a> •
  <a href="#local-development">Local Setup</a> •
  <a href="#production-deployment">Deployment</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/version-v1.1.1-FAFAFA?style=flat-square&labelColor=09090B" alt="Version v1.1.1" />
  <img src="https://img.shields.io/badge/Laravel-13-FAFAFA?style=flat-square&labelColor=18181B" alt="Laravel 13" />
  <img src="https://img.shields.io/badge/React-19_%2B_TypeScript-FAFAFA?style=flat-square&labelColor=18181B" alt="React 19 + TypeScript" />
  <img src="https://img.shields.io/badge/Inertia.js-3-FAFAFA?style=flat-square&labelColor=18181B" alt="Inertia.js 3" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-v4-FAFAFA?style=flat-square&labelColor=18181B" alt="Tailwind CSS v4" />
  <img src="https://img.shields.io/badge/Gemini_AI-BYOK-22C55E?style=flat-square&labelColor=0E2618" alt="Gemini AI BYOK" />
  <img src="https://img.shields.io/badge/PWA-Native_Feel-FAFAFA?style=flat-square&labelColor=18181B" alt="PWA Native Feel" />
</p>

---

## Overview

**Ascend** is a mobile-first Progressive Web App (PWA) crafted for progressive-overload gym training, full macro & micronutrient tracking (manual + Google Gemini Vision photo/label/text scanning), outdoor GPS running routes, interactive anatomical muscle volume (`%`), full-year consistency heatmaps, and custom weekly training schedules.

Designed with an **Obsidian Monochrome + Micro-Accent** visual system (`#09090B` canvas, `#111114` surfaces, `#FAFAFA` foregrounds, `Geist` + `Geist Mono` typography) and tuned Framer Motion physics, Ascend runs with **Bring-Your-Own-Key (BYOK) Google Gemini AI** and **zero recurring third-party API costs**.

---

## What's New in v1.1.1

- **120fps GPU-Composited Apex Rise Splash Screen** — 1.4s pure `transform` + `opacity` Obsidian monolith & Apex Arrow reveal (zero layout reflow, plays once per session, tap-to-skip, respects `prefers-reduced-motion`).
- **9:16 Story Portrait Proof Cards (`1080×1920`)** — Full-screen portrait PNG exports for both GPS Runs and Gym Workouts ready for Instagram Stories & WhatsApp Status.
- **Isolated Map Stacking (`isolate z-0`)** — Traps Leaflet map panes cleanly inside their container so Finish Run, Discard, and Route Inspector modals always float cleanly above the map.
- **Native-App Mobile Ergonomics** — Pinch & double-tap zoom locked on the app shell (while preserving zoom inside Leaflet maps), iPhone Notch / Dynamic Island safe-area spacing + translucent status bar shield, and full-bleed Obsidian PWA icons.
- **86-Exercise Library & Grouped Muscle Picker** — Expanded with 35+ gym machine & cable exercises, sticky muscle-group headers, full-width search, and 4-way equipment filtering (`All · Machine · Cable · Free Wt`).
- **Editable Weekly Routine Schedule (`Mon–Sun`)** — Assign any of your routines (or *Quick Workout* / *Rest Day*) to exact weekdays in Settings; **Today** and **Calendar** automatically load each day's scheduled routine.
- **Sleek Athletic Front & Back Muscle Anatomy** — Custom minimalist monochrome anatomical SVG with `Both / Front / Back` spring switcher.
- **Zero-Scroll 12-Month Annual Heatmap** — View all 12 months (`JAN`–`DEC`) at once on mobile (3×4 grid) with a single-year `< 2026 >` directional slide stepper and 1-tap day inspection.
- **True Still-Photo AI Camera Capture** — Instant white shutter flash, frozen captured frame, and monochrome scanning sweep during Gemini analysis.
- **Directional Slides & Spring Micro-Interactions** — Fluid horizontal slide transitions across Onboarding, Ascend tabs, Annual Heatmap years, and GPS Run modes, plus tactile spring pills and animated meal cards.

---

## Features

### 1. Auth & Mandatory 3-Step Body Onboarding
- **Google OAuth** (Laravel Socialite) and **Email/Password** authentication.
- Optional **invite-only email whitelist** (`ASCEND_ALLOWED_EMAILS`) cached safely via `config/ascend.php`.
- Directional 3-step **Body Profile Onboarding** using **Mifflin-St Jeor** to compute BMR, TDEE, daily calories, protein/carbs/fat, hydration targets, preferred training days, and starter Push / Pull / Legs routines.

### 2. Today Command Center (`/today`)
- Daily calorie & macro progress (`Protein`, `Carbs`, `Fat`) plus active run calorie credit.
- Smart **Scheduled Gym Day vs Planned Rest Day** hero card automatically loaded from your weekly routine schedule, with 1-tap workout start or resume.
- Quick **Hydration (`+250ml`)** and **Body Weight** check-ins with 7-day trend delta, 7-day consistency strip, streak counter, and live lowest-trained muscle insight.

### 3. Train Hub & Volm-Style Gym Logger (`/train`)
- Full **Routine CRUD** backed by an **86-exercise library** (Barbell, Dumbbell, Bodyweight, Cable, and 35+ Plate-Loaded / Pin-Loaded Gym Machines) organized by muscle group.
- **Active Workout Logger** (`/train/active/{workout}`):
  - Previous-session ghost sets, real-time **Estimated 1RM**, and automatic **PR detection**.
  - Set types (`Warmup`, `Working`, `Drop`, `Failure`), tactile pop completion checkmarks, built-in **Barbell Plate Calculator**, and **Discard/Cancel** confirmation modal.
  - **Persistent Cross-Tab Rest Timer** that stays active while navigating between tabs.
  - **Workout Proof Photos** (up to 4 per session) and **1080×1920 Workout Proof Card PNG** export.

### 4. Native GPS Run Tracker (`/train/run`)
- 100% free built-in alternative to paid running APIs.
- **Ascend Obsidian Google Maps** — custom monochrome street tiles + Dark Hybrid Satellite toggle, `+ / −` zoom, GPS re-center, and automatic lock to your live location.
- Real-time **Haversine distance**, elapsed timer, live & average pace (`/km`), automatic km splits, elevation gain, and calorie sync to **Fuel** and **Calendar**.
- Includes **Live GPS**, **Desktop Demo Simulator**, **Manual Log**, **Route Inspector**, and **1080×1920 Run Proof Card PNG** export with glowing route trace.

### 5. Fuel & Gemini AI Snap-to-Macro (`/fuel`)
- Animated Date Navigator (`< Date >`) with daily macro bars and **Complete Nutrition Profile**:
  - Fiber, Sugar, Saturated / Unsaturated / Trans Fat, Cholesterol, Sodium, Potassium.
  - Vitamins (`A`, `C`, `D`, `B12`) and Minerals (`Calcium`, `Iron`, `Magnesium`, `Zinc`).
- **Gemini Vision Scanner** with 4-segment `Breakfast · Lunch · Dinner · Snack` pill selector:
  - **Photo Scan** (still-photo shutter flash + frozen preview + `768px` fast compression), **Nutrition Label Scan**, and **Quick Text Log**.
  - Editable item-by-item breakdown, portion multiplier (`0.5×` – `2.0×`), 1-tap **Saved Presets**, and animated meal cards.

### 6. Ascend Analytics (`/ascend`)
- **Interactive Front & Back Athletic Muscle Map (`%`)**: calculates effective volume (`Primary 1.0×`, `Secondary 0.5×`) against weekly targets, displays `48h` recovery readiness, and switches smoothly between `Both / Front / Back`.
- **Multi-Range Workout Calendar**: `Week`, `Month`, **No-Scroll 12-Month Annual Heatmap** (`JAN`–`DEC` with `< 2026 >` year stepper), and `All-Time` stats combining gym workouts, GPS runs, and scheduled routines.
- **7-Day Body Weight Trend SVG**, **Strength Milestones CRUD** (`+2.5 kg` quick increment), and **Proof Photo Gallery**.

### 7. Weekly Schedule, BYOK Gemini AI & `✦ Ask Ascend` (`/settings`)
- **Weekly Routine Schedule (`Mon–Sun`)**: map each weekday to any routine, Quick Workout, or Rest Day with 1-tap saving.
- **Encrypted Per-User Gemini API Key**: 0-token automatic account model detection, defaulting to fast **`gemini-3.5-flash-lite`** with automatic timeout/error fallback.
- **`✦ Ask Ascend` Drawer**: global AI fitness & nutrition coach powered by a compact ~200-token live snapshot of your macros, muscle gaps, and recent workouts.

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Backend** | PHP 8.4+, Laravel 13, Laravel Socialite (Google OAuth), Eloquent ORM |
| **Frontend** | React 19, TypeScript, Inertia.js 3, Tailwind CSS v4, Framer Motion, Lucide Icons |
| **Maps & Export** | Leaflet + Custom Obsidian Google Maps Tiles, HTML5 Canvas (`1080×1920` PNG Proof Cards) |
| **AI Engine** | Google Gemini REST API (Per-user encrypted BYOK, Vision + Flash-Lite Chat) |
| **Database** | SQLite (zero-config local & production) or MySQL / PostgreSQL |
| **PWA & Build** | Vite 8, Web App Manifest, Static Service Worker, Full-Bleed Obsidian PNG Icons |
| **Testing** | PHPUnit 12 Feature Test Suite (7 tests · 88 assertions) + TypeScript (`tsc --noEmit`) |

---

## Project Structure

```text
.
├── app/
│   ├── Http/
│   │   ├── Controllers/
│   │   │   ├── Auth/AuthController.php        # Google OAuth, Email auth, Invite whitelist
│   │   │   ├── OnboardingController.php       # 3-step Body Profile & preferred gym days
│   │   │   ├── TodayController.php            # Command Center, scheduled routine, hydration & weight
│   │   │   ├── TrainController.php            # Routines CRUD, Active workout, PRs, Photos
│   │   │   ├── RunController.php              # Built-in GPS Run Tracker CRUD
│   │   │   ├── FuelController.php             # Meals CRUD, Complete Nutrition, Gemini AI Scan
│   │   │   ├── AscendController.php           # Muscle Map, Annual Calendar, Proof Gallery, Goals
│   │   │   ├── SettingsController.php         # Weekly Routine Schedule + Gemini BYOK
│   │   │   └── AskAscendController.php        # Contextual AI drawer endpoint
│   │   └── Middleware/
│   │       ├── EnsureOnboardingCompleted.php  # Enforces body profile completion
│   │       ├── HandleInertiaRequests.php      # Shared auth, profile, integrations & AI snapshot
│   │       └── SecurityHeaders.php            # HSTS, Permissions-Policy (camera/geo), XFO
│   ├── Models/                                # User, UserProfile, Workout, MealLog, Run, etc.
│   └── Services/
│       ├── AnalyticsService.php               # Muscle Map %, 12-Month Annual Heatmap, Schedule
│       ├── GeminiService.php                  # 0-token model detection, Vision JSON & Fallback
│       └── NutritionCalculator.php            # Mifflin-St Jeor & starter PPL routine seeder
├── brand-assets/                              # Apex Arrow SVG & PNG brand exports
├── config/ascend.php                          # Cached invite-only email whitelist config
├── database/
│   ├── migrations/                            # Core tables, runs, gym_days, gym_schedule
│   └── seeders/AscendExerciseSeeder.php       # 86 exercises (35+ machines & cables)
├── design-system/ascend/MASTER.md             # Obsidian Monochrome design system specification
├── public/
│   ├── icons/                                 # Full-bleed iOS & Android PWA PNG icons
│   ├── manifest.webmanifest                   # Standalone PWA manifest
│   └── sw.js                                  # Static-asset Service Worker
├── resources/
│   ├── css/app.css                            # Tailwind v4 tokens, iOS safe-areas, Splash & Maps CSS
│   └── js/
│       ├── components/                        # AscendSplash, MuscleMapSvg, ExercisePickerList, LiveRunMap, AskAscendDrawer
│       ├── contexts/RestTimerContext.tsx      # Persistent SPA rest timer
│       ├── layouts/AppLayout.tsx              # Mobile 4-tab bar, desktop sidebar, notch shield
│       ├── lib/                               # motion.ts, http.ts, proofCard.ts, runCard.ts
│       └── Pages/                             # SignIn, Onboarding, Today, Train, Run, Fuel, Ascend, Settings
├── tests/Feature/AscendFlowTest.php           # End-to-end feature & security hardening tests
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
3. Clone the repository outside `public_html`, create `.env`, and run:

```bash
cd ~/ascend
bash deploy.sh
```

`deploy.sh` automatically detects PHP 8.4+, pulls `main`, installs production Composer dependencies (`--no-dev --optimize-autoloader`), initializes `database/database.sqlite` if using SQLite, generates `APP_KEY` if missing, runs all migrations & idempotent exercise seeders, links `public/storage`, and caches Laravel config, events, routes, and views.

4. Add your production domain in **Google Cloud Console → Google Auth Platform → Clients**:
   - **Authorized JavaScript origins:** `https://ascend.bhareswara.site`
   - **Authorized redirect URIs:** `https://ascend.bhareswara.site/auth/google/callback`
5. Verify health check at `https://ascend.bhareswara.site/up`.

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

The test suite ([AscendFlowTest.php](tests/Feature/AscendFlowTest.php)) verifies **7 test suites / 88 assertions**, covering:
- Guest redirects & mandatory body onboarding enforcement
- Workout logging, 1RM/PR calculation, routine CRUD, workout cancellation
- Full nutrition meal logging & saved presets
- Strength goal milestones CRUD & built-in GPS Run Tracker CRUD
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
