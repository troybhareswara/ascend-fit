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
  <a href="#tech-stack">Tech Stack</a> •
  <a href="#local-development">Local Setup</a> •
  <a href="#production-deployment">Deployment</a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/version-v1.0.0-FAFAFA?style=flat-square&labelColor=09090B" alt="Version v1.0.0" />
  <img src="https://img.shields.io/badge/Laravel-13-FAFAFA?style=flat-square&labelColor=18181B" alt="Laravel 13" />
  <img src="https://img.shields.io/badge/React-19_%2B_TypeScript-FAFAFA?style=flat-square&labelColor=18181B" alt="React 19 + TypeScript" />
  <img src="https://img.shields.io/badge/Inertia.js-3-FAFAFA?style=flat-square&labelColor=18181B" alt="Inertia.js 3" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-v4-FAFAFA?style=flat-square&labelColor=18181B" alt="Tailwind CSS v4" />
  <img src="https://img.shields.io/badge/Gemini_AI-BYOK-22C55E?style=flat-square&labelColor=0E2618" alt="Gemini AI BYOK" />
  <img src="https://img.shields.io/badge/PWA-iOS_%26_Android-FAFAFA?style=flat-square&labelColor=18181B" alt="PWA Ready" />
</p>

---

## Overview

**Ascend** is a mobile-first Progressive Web App (PWA) for tracking progressive-overload gym training, full macro & micronutrient intake (manual + Google Gemini Vision photo/label/text scanning), outdoor GPS running routes, interactive anatomical muscle volume (`%`), multi-range workout calendars, and body/strength goals.

Designed with an **Obsidian Monochrome + Micro-Accent** visual language (`#09090B` canvas, `#111114` surfaces, `#FAFAFA` crisp foregrounds, `Geist` + `Geist Mono` typography), Ascend is built for personal and small-group use with **Bring-Your-Own-Key (BYOK) Gemini AI** and **zero recurring third-party API fees**.

---

## Features

### 1. Auth & Mandatory 3-Step Body Onboarding
- **Google OAuth** (Laravel Socialite) and **Email/Password** authentication.
- Optional **invite-only email whitelist** via `ASCEND_ALLOWED_EMAILS` (cached safely through `config/ascend.php`).
- Mandatory 3-step **Body Profile Onboarding** that computes BMR, TDEE, daily calorie/macro/hydration targets using **Mifflin-St Jeor**, logs baseline weight, and auto-seeds starter Push / Pull / Legs routines.

### 2. Today Command Center (`/today`)
- Daily calorie & macro progress (`Protein`, `Carbs`, `Fat`) plus active run calorie credit.
- One-tap **Hydration (`+250ml`)** and **Body Weight** check-ins with 7-day trend delta.
- Next scheduled routine quick-start, active session resume banner, 7-day consistency strip, streak counter, and live lowest-trained muscle callout.

### 3. Train Hub & Volm-Style Gym Logger (`/train`)
- Full **Routine CRUD** backed by a seeded 33-exercise library with primary & secondary muscle mappings.
- **Active Workout Logger** (`/train/active/{workout}`):
  - Previous-session ghost sets for progressive overload.
  - Real-time **Estimated 1RM** and automatic **PR detection**.
  - Set types (`Warmup`, `Working`, `Drop`, `Failure`), built-in **Barbell Plate Calculator**, and **Discard/Cancel** confirmation modal.
  - **Persistent Cross-Tab Rest Timer** that stays alive while navigating across the app.
  - **Workout Proof Photos** (up to 4 photos per session) and **1080×1350 Workout Proof Card PNG** export featuring the Apex Arrow mark.

### 4. Native GPS Run Tracker (`/train/run`)
- 100% free built-in alternative to paid fitness APIs.
- **Ascend Obsidian Google Maps** (custom monochrome street map + Dark Hybrid Satellite toggle, zoom controls, live GPS re-center, and auto-lock to current position).
- Real-time **Haversine distance**, elapsed time, live & average pace (`/km`), automatic kilometer splits, elevation gain, and calorie estimation synced directly to **Fuel** and **Calendar**.
- Supports **Live GPS**, **Desktop Demo Simulator**, **Manual Run Log**, interactive **Route Inspector**, and **1080×1350 Run Proof Card PNG** export with glowing GPS route trace.

### 5. Fuel & Gemini AI Snap-to-Macro (`/fuel`)
- Date navigator (`< Date >`) with daily macro rings and **Complete Nutrition Breakdown**:
  - Fiber, Sugar, Saturated / Unsaturated / Trans Fat, Cholesterol, Sodium, Potassium.
  - Vitamins (`A`, `C`, `D`, `B12`) and Minerals (`Calcium`, `Iron`, `Magnesium`, `Zinc`).
- **Gemini Vision Scanner** with 4-segment `Breakfast · Lunch · Dinner · Snack` selector:
  - **Plate Photo** (client-side `768px` JPEG compression for sub-second uploads), **Nutrition Label Scan**, and **Quick Text Log**.
  - Editable item-by-item breakdown & portion multiplier (`0.5×` – `2.0×`) before saving.
  - Save any meal as a **1-Tap Preset** or log manually.

### 6. Ascend Analytics (`/ascend`)
- **Interactive Front/Back SVG Muscle Map (`%`)**: calculates effective volume (`Primary 1.0×`, `Secondary 0.5×`) against weekly targets, displays recovery status (`48h` cycle), and highlights under-trained muscle groups.
- **Multi-Range Workout Calendar**: `Week`, `Month`, `Year` (volume intensity heatmap), and `All-Time` stats (total sessions, tonnage, streaks, PRs) combining both gym workouts and GPS runs.
- **7-Day Body Weight Trend SVG**, **Strength Milestones CRUD** (`+2.5 kg` quick-bump), and **Proof Photo Gallery**.

### 7. BYOK Gemini AI Engine & `✦ Ask Ascend` (`/settings`)
- Each user enters their own **Google AI Studio API Key** (stored encrypted at rest via Laravel `encrypted` casts).
- **0-token automatic account model detection** with dual-slot routing (Vision & Chat), defaulting to fast **`gemini-3.5-flash-lite`** with automatic timeout/error fallback.
- **`✦ Ask Ascend` Drawer**: global AI coach powered by a compact ~200-token live snapshot of your current macros, muscle gaps, and recent workouts.

### 8. Native-Feel Mobile PWA
- Full-bleed Obsidian **Apex Arrow** icons (`180×180` Apple Touch Icon, `192×192`, `512×512`).
- **iPhone Notch / Dynamic Island safe-area support** (`env(safe-area-inset-top)`, translucent obsidian status-bar shield, sticky safe offsets, and Home Indicator bottom padding).
- Static-asset-only **Service Worker** (`public/sw.js`) that never interferes with auth, CSRF, Gemini API requests, or map tiles.

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Backend** | PHP 8.4+, Laravel 13, Laravel Socialite (Google OAuth), Eloquent ORM |
| **Frontend** | React 19, TypeScript, Inertia.js 3, Tailwind CSS v4, Framer Motion, Lucide Icons |
| **Maps & Canvas** | Leaflet + Custom Obsidian Google Maps Tiles, HTML5 Canvas (`1080×1350` PNG Proof Cards) |
| **AI Engine** | Google Gemini REST API (Per-user encrypted BYOK, Vision + Flash-Lite Chat) |
| **Database** | SQLite (zero-config local & production) or MySQL / PostgreSQL |
| **PWA & Build** | Vite 8, Web App Manifest, Service Worker, Full-Bleed PNG Icons |
| **Testing** | PHPUnit 12 Feature Test Suite + TypeScript Strict Typecheck (`tsc --noEmit`) |

---

## Project Structure

```text
.
├── app/
│   ├── Http/
│   │   ├── Controllers/
│   │   │   ├── Auth/AuthController.php        # Google OAuth, Email auth, Invite whitelist
│   │   │   ├── OnboardingController.php       # Mandatory 3-step Body Profile setup
│   │   │   ├── TodayController.php            # Command Center, hydration & weight logs
│   │   │   ├── TrainController.php            # Routines CRUD, Active workout, PRs, Photos
│   │   │   ├── RunController.php              # Built-in GPS Run Tracker CRUD
│   │   │   ├── FuelController.php             # Meals CRUD, Full Nutrition, Gemini AI Scan
│   │   │   ├── AscendController.php           # Muscle Map, Calendar, Proof Gallery, Goals
│   │   │   ├── SettingsController.php         # Gemini BYOK + Auto-detect models
│   │   │   └── AskAscendController.php        # Contextual AI drawer endpoint
│   │   └── Middleware/
│   │       ├── EnsureOnboardingCompleted.php  # Enforces body profile completion
│   │       ├── HandleInertiaRequests.php      # Shared auth, profile, integrations & AI snapshot
│   │       └── SecurityHeaders.php            # HSTS, Permissions-Policy (camera/geo), XFO
│   ├── Models/                                # User, Profile, Integration, Workout, MealLog, Run, etc.
│   └── Services/
│       ├── AnalyticsService.php               # Muscle Map %, Calendar W/M/Y/All, AI context
│       ├── GeminiService.php                  # 0-token model detection, Vision JSON & Fallback
│       └── NutritionCalculator.php            # Mifflin-St Jeor & default PPL routine seeder
├── brand-assets/                              # Apex Arrow SVG & PNG brand exports
├── config/ascend.php                          # Cached invite-only email whitelist config
├── database/
│   ├── migrations/                            # Core Ascend tables + GPS runs table
│   └── seeders/AscendExerciseSeeder.php       # 33 exercises with primary/secondary muscles
├── design-system/ascend/MASTER.md             # Obsidian Monochrome design system specification
├── public/
│   ├── icons/                                 # Full-bleed iOS & Android PWA PNG icons
│   ├── manifest.webmanifest                   # Standalone PWA manifest
│   └── sw.js                                  # Static-asset Service Worker
├── resources/
│   ├── css/app.css                            # Tailwind v4 tokens, iOS safe-areas, Obsidian Maps CSS
│   └── js/
│       ├── components/                        # LiveRunMap, MuscleMapSvg, AskAscendDrawer, LogoApex
│       ├── contexts/RestTimerContext.tsx      # Persistent SPA rest timer
│       ├── layouts/AppLayout.tsx              # Mobile 4-tab bar, desktop sidebar, notch shield
│       ├── lib/                               # motion.ts, http.ts, proofCard.ts, runCard.ts
│       └── Pages/                             # SignIn, Onboarding, Today, Train, Run, Fuel, Ascend, Settings
├── tests/Feature/AscendFlowTest.php           # End-to-end feature & security hardening tests
├── deploy.sh                                  # Zero-downtime Hostinger/Linux SSH deploy script
├── DEPLOY.md                                  # Detailed production deployment guide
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

# 4. Prepare SQLite database, run migrations & seed exercise library
touch database/database.sqlite
php artisan migrate
php artisan db:seed --class=AscendExerciseSeeder
php artisan storage:link

# 5. Build frontend assets & start local server
npm run build
php artisan serve
```

Visit `http://127.0.0.1:8000`. In `APP_ENV=local`, a **Local Preview · Demo Account** button is available on `/login` with realistic pre-seeded workouts, meals, weight trend, and a GPS run (automatically disabled with `403` in production).

For hot-reloading frontend changes during development:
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

> **Note:** Google Gemini API keys are **not** stored in `.env`. Each user configures their own personal Google AI Studio API key inside **Settings**, where it is encrypted per user in the database.

---

## Production Deployment

Ascend ships with an automated SSH deployment script ([deploy.sh](deploy.sh)) and a complete deployment checklist ([DEPLOY.md](DEPLOY.md)).

### Quick Deploy via SSH (Hostinger / Linux VPS)

1. Point your domain document root (or `public_html` symlink) to `~/ascend/public`.
2. Ensure **PHP 8.4+** and **HTTPS/SSL** are active (HTTPS is required by iOS/Android for Camera, GPS Geolocation, Google OAuth, and PWA installation).
3. Clone the repo outside `public_html`, create `.env`, and run:

```bash
cd ~/ascend
bash deploy.sh
```

`deploy.sh` automatically detects PHP 8.4+, pulls `main`, installs production Composer dependencies (`--no-dev --optimize-autoloader`), creates `database/database.sqlite` if using SQLite, generates `APP_KEY` if missing, runs migrations & seeders, links `public/storage`, and caches Laravel config, events, routes, and views.

4. Add your production domain to **Google Cloud Console → Google Auth Platform → Clients**:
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

The test suite (`tests/Feature/AscendFlowTest.php`) verifies:
- Guest redirects & mandatory body onboarding enforcement
- Workout logging, 1RM/PR calculation, routine CRUD, workout cancellation
- Full nutrition meal logging & saved presets
- Strength goal milestones CRUD & built-in GPS Run Tracker CRUD
- Production hardening: `/up` health check, security headers, cached `ASCEND_ALLOWED_EMAILS` whitelist, and `403` demo login block outside `local`

---

## Security & Hardening

- **Encrypted Secrets at Rest:** User Gemini API keys are stored using Laravel's `encrypted` model cast and never returned raw to the frontend.
- **Reverse Proxy & HTTPS Enforcement:** Trusts reverse proxies (`X-Forwarded-Proto`) and enforces HTTPS URL generation in production.
- **Security Headers:** Sets `X-Frame-Options: SAMEORIGIN`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Strict-Transport-Security` over HTTPS, and `Permissions-Policy: camera=(self), geolocation=(self), microphone=(), payment=(), usb=()`.
- **Rate Limiting:** Dedicated throttles on authentication (`15/min/IP`), Gemini AI endpoints (`20/min/user`), and proof photo uploads (`20/min/user`).
- **Root Safeguard:** Includes a root `.htaccess` guard if hosted inside shared hosting web roots, plus zero-exposure symlink deployment outside `public_html`.

---

## License

Built for personal and friends fitness tracking. Licensed under the [MIT License](https://opensource.org/licenses/MIT).
