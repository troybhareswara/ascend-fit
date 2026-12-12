# Product Requirements Document (PRD) — Ascend

**Versi:** 1.0  
**Produk:** Ascend — Personal Gym, Full Nutrition & Goals Web App (PWA)  
**Target Domain:** `https://ascend.bhareswara.site`  
**Stack Utama:** Laravel + Inertia.js + React + Tailwind CSS (PWA)  
**Target Pengguna:** Pemakaian pribadi dan lingkaran teman dekat (multi-user)

---

## 1. Visi & Ringkasan Produk

**Ascend** adalah web app (*mobile-first PWA*) yang menyatukan tiga pilar utama kebugaran dalam satu *command center* yang cepat, bersih, dan minim distraksi:

1. **Train (Gym Tracker ala Volm):** Pencatatan latihan beban yang super cepat untuk dipakai satu tangan di gym, fokus pada *progressive overload*, dilengkapi foto bukti latihan (*Workout Proof Photo*).
2. **Fuel (Macro & Detail Gizi Lengkap):** Pelacakan kalori, makronutrisi, hidrasi, serta **detail mikronutrisi lengkap** melalui input manual, *Saved Meals*, maupun **AI Photo Scan (*Snap-to-Macro*)** menggunakan Gemini API Key akun Google masing-masing user (BYOK).
3. **Ascend (Analytics, Muscle Map, Calendar & Goals):** Visualisasi **peta otot anatomi (%)**, kalender latihan multi-rentang (**Week · Month · Year · All-Time**), galeri progres foto, target berat badan & angkatan, serta sinkronisasi 2 arah dengan **Strava**.

### Nilai Pembeda
- Menggabungkan kecepatan & estetika minimalis **Volm** dengan pelacakan nutrisi lengkap & goals yang saling terhubung.
- **Obsidian Monochrome + Micro-Accent:** 95% hitam-abu-putih tajam, hanya ~5% aksen warna halus untuk sinyal status penting.
- **Zero Server AI Cost (BYOK):** Setiap user menghubungkan Gemini API Key pribadi dengan *auto-detect model* dan routing hemat token.

---

## 2. Identitas Brand & Design System

### 2.1 Logo
- **Inisial Huruf `A` saja** (monogram ikonik untuk App Icon, Splash Screen, Favicon `ascend.bhareswara.site`, dan watermark *Monochrome Proof Card*).
- Eksplorasi awal di Figma mencakup 3 arah konsep:
  1. **Apex Arrow:** `A` geometris tajam dengan *negative space* panah naik (*progressive overload*).
  2. **Stacked Ascend:** `A` tersusun dari bilah/bar bertingkat (simbol set, beban, dan kenaikan).
  3. **Broken-Bar Minimal:** `A` ultra-minimal tanpa crossbar penuh dengan celah diagonal presisi.

### 2.2 Warna (*Obsidian Monochrome + Micro-Accent*)
| Token | Hex | Kegunaan |
| :--- | :--- | :--- |
| `bg/canvas` | `#09090B` | Background utama (OLED true dark) |
| `bg/surface` | `#111114` | Kartu & panel utama |
| `bg/elevated` | `#18181B` | Modal, bottom sheet, dropdown |
| `border/subtle` | `#27272A` | Hairline border (1px) |
| `text/primary` | `#FAFAFA` | Judul, angka utama, tombol primer |
| `text/secondary` | `#A1A1AA` | Label, metadata, teks pendukung |
| `text/muted` | `#52525B` | Placeholder, nilai *ghost/previous*, inactive state |
| `accent/success` | `#22C55E` | Micro-accent: New PR, set selesai, target tercapai |
| `accent/warning` | `#F59E0B` | Micro-accent: Mendekati batas kalori / recovery |
| `accent/danger` | `#EF4444` | Micro-accent: Over-budget kalori, failure set, aksi hapus |
| `accent/ai` | `#CBD5E1` | Shimmer/spark halus untuk fitur Gemini AI |

### 2.3 Tipografi & Layout
- **UI Font:** `Inter` / `Geist Sans`
- **Numeric / Metric Font:** `JetBrains Mono` / `tabular-nums` (wajib untuk beban `kg`, repetisi, timer `01:30`, kalori, dan gramasi).
- **Mobile-First PWA:** Desain utama `390×844` dengan 4 tab navigasi bawah (`Today · Train · Fuel · Ascend`) + tombol header `✦ Ask Ascend`, responsif melebar ke layout dashboard 2–3 kolom di desktop.

---

## 3. Pengguna, Autentikasi & Onboarding Wajib

### 3.1 Autentikasi (`Login with Google`)
- **Primary Auth:** **Login with Google** menggunakan **Laravel Socialite** (otomatis mengisi nama, email, dan avatar Google).
- **Fallback Auth:** Login/Register menggunakan Email & Password / Magic Link.
- **Kontrol Akses (Opsional):** Mode *open registration* atau *email whitelist* (invite-only untuk pribadi & teman dekat).

### 3.2 Mandatory Body Profile Onboarding (Pasca-Login Pertama)
User **wajib** melengkapi profil tubuh sebelum dapat masuk ke dashboard `Today` (dilindungi middleware Laravel):

1. **Step 1 — Body Metrics:**
   - Jenis kelamin biologis (*Male / Female* — untuk akurasi rumus BMR Mifflin-St Jeor).
   - Usia / Tanggal lahir.
   - Tinggi badan (`cm`) dan Berat badan saat ini (`kg`).
   - Opsional: Estimasi *Body Fat %* & Target berat badan (`kg`).
   - *Otomatisasi:* Berat badan awal langsung disimpan sebagai entri pertama di `weight_logs`.
2. **Step 2 — Activity Level & Goal Mode:**
   - Aktivitas harian (*Sedentary / Light / Moderate / Very Active*) & frekuensi gym per minggu (`3x / 4x / 5x / 6x`).
   - Pilih mode tujuan: **Cut (Fat Loss)** · **Lean Bulk (Muscle Gain)** · **Body Recomp** · **Maintain** (termasuk kecepatan progres, misal `-0.5 kg/minggu` atau `+0.25 kg/minggu`).
3. **Step 3 — Your Ascend Plan (Preview & Konfirmasi):**
   - Kalkulasi otomatis **BMR, TDEE, Target Kalori Harian, Macro Split** (tinggi protein `~1.8–2.2 g/kg` BB), **Target Air Minum**, dan rekomendasi split latihan awal.
   - User dapat menyesuaikan angka secara manual sebelum menekan **"Enter Ascend"**.

---

## 4. Fitur Inti & Kebutuhan Fungsional

### 4.1 Tab `Today` — Command Center
- Greeting + tanggal aktif + akses cepat tombol `✦ Ask Ascend` dan Settings/Profile di header.
- **Daily Fuel Card:** Progress ring/bar Kalori tersisa, breakdown **Protein / Carbs / Fat** (monochrome contrast hierarchy), & quick `+250ml` air minum.
- **Today's Workout Card:** Menampilkan jadwal routine hari ini (*1-tap Start Workout*) atau status selesai jika sudah latihan.
- **Week Consistency Strip (7 Hari):** Indikator cepat hari gym, aktivitas Strava, dan kepatuhan macro minggu berjalan.
- **Quick Weight Log & 1-Line AI Insight:** Input cepat berat badan harian + 1 baris insight ter-cache berbasis data aktual.

### 4.2 Tab `Train` — Gym Tracker (DNA Volm) & Workout Proof Photo
- **Workout Hub:** Tombol *Quick Start Empty Workout*, daftar **Routines / Splits** (bawaan PPL, Upper/Lower, Full Body + Custom Routine builder), dan riwayat sesi terakhir.
- **Active Workout Logger:**
  - Sticky header: nama sesi, durasi berjalan, dan tombol **Finish**.
  - **Floating Rest Timer Pill:** countdown otomatis setelah set dicentang (`-15s / +15s / Skip`), tetap aktif meski berpindah tab (SPA state via Inertia/React).
  - **Exercise Card:** tabel ringkas `SET | PREVIOUS | KG | REPS | ✓`, dukungan tipe set (`W` Warmup, `N` Working, `D` Drop Set, `F` Failure), catatan latihan, dan opsional RPE/RIR.
  - **Auto PR & 1RM Detection:** deteksi otomatis *Personal Record* (beban tertinggi, estimasi 1RM Epley/Brzycki, atau volume terbaik) dengan micro-accent emerald.
  - **Plate Calculator:** kalkulator cepat susunan piringan barbell di sisi kanan/kiri.
- **Workout Proof Photo & Summary:**
  - Di layar **Finish Workout** (maupun saat edit riwayat), user dapat mengambil/mengunggah **1–4 foto bukti workout** (*gym check-in / post-workout pump / PR proof*).
  - Foto otomatis di-compress ringan di sisi browser sebelum upload ke Laravel Storage.
  - **Monochrome Proof Card:** generator kartu ringkasan workout (foto bukti + overlay Logo `A`, nama split, durasi, total tonase `kg`, dan badge PR) yang dapat diunduh atau dibagikan.

### 4.3 Tab `Fuel` — Macro & Detail Gizi Lengkap
- **Daily Macro Overview:** Kalori terpakai vs target, progress **Protein (putih solid)**, **Carbs (abu terang)**, **Fat (abu gelap)**, plus **Active Calories** dari Strava (jika diaktifkan).
- **Detail Gizi Lengkap (*Full Nutrition Breakdown*):**
  - *Sub-Makro:* Serat (*Fiber*), Gula (*Sugar*), Lemak Jenuh (*Saturated*), Lemak Tak Jenuh (*Unsaturated*), Lemak Trans, Kolesterol.
  - *Elektrolit & Hidrasi:* Sodium (Natrium), Kalium (Potassium), serta **Hydration Tracker** (`ml` / `L` dengan tombol cepat `+250ml`, `+500ml`).
  - *Mikronutrisi Utama:* Vitamin A, B12, C, D, E, Zat Besi (*Iron*), Kalsium, Magnesium, Zinc.
- **3 Mode Logging Makanan:**
  1. **AI Snap-to-Macro (Foto Makanan via Gemini):**
     - Ambil foto dari kamera HP atau galeri + kolom **1 baris konteks opsional** (misal: *"nasi setengah porsi, dada ayam panggang tanpa kulit, sambal sedikit"*).
     - Gemini mengembalikan **Structured JSON** yang memecah setiap item di piring (nama item, estimasi gramasi, kalori, P/C/F, dan seluruh detail gizi lengkap + *confidence level* & catatan bahan tersembunyi seperti minyak/saus).
     - **Layar Review & Koreksi:** user bisa ubah pengali porsi (`0.5x / 1x / 1.5x`), edit gram/nilai per item, lalu klik **Log Meal** atau sekaligus **Save as Preset**.
  2. **Add Manual & Quick Text Log:** input manual gramasi/gizi atau ketik deskripsi singkat makanan (*parsed* via Gemini Flash-Lite).
  3. **Saved Meals & Recent Foods:** simpan menu rutin harian agar pencatatan cukup 1 klik.

### 4.4 Tab `Ascend` — Analytics, Muscle Map, Calendar & Goals
- **Interactive Visual Muscle Map (Depan & Belakang):**
  - Ilustrasi anatomi SVG minimalis (tampak **Front** dan **Back**) dengan gradasi monochrome dari `0%` (gelap/outline) hingga `100%` (putih terang).
  - **Sistem Perhitungan Akurat:** setiap latihan memetakan **Primary Muscle (`1.0x` set)** dan **Secondary Muscle (`0.5x` set)**.
  - **2 Mode Tampilan Persentase (%):**
    - *This Week (`% Target Volume Mingguan`):* membandingkan total working sets minggu ini terhadap target hipertrofi per otot (default dapat dikustomisasi, misal Chest/Back/Quads = 12 set, Biceps/Triceps/Calves = 8 set).
    - *Month / Year / All-Time (`% Distribusi Latihan`):* menampilkan proporsi % otot yang dilatih agar *imbalance* langsung terlihat.
  - **Interaksi Klik Otot:** klik otot pada gambar membuka kartu detail (persentase, jumlah set, total volume `kg`, daftar latihan penyumbang, dan estimasi *recovery status*).
- **Workout & Consistency Calendar (`Week · Month · Year · All-Time`):**
  - **Week:** detail 7 hari (nama split, volume, aktivitas Strava, kepatuhan macro).
  - **Month:** grid bulanan dengan intensitas kontras + ikon kamera kecil jika ada foto bukti; klik tanggal membuka *Day Detail Sheet* (workout, foto bukti, cardio Strava, & ringkasan macro hari itu).
  - **Year:** heatmap 365 hari gaya monochrome.
  - **All-Time / Overall:** total sesi workout, total tonase beban (`ton`), *current & longest streak*, rata-rata sesi/minggu, dan konsistensi keseluruhan.
- **Proof Gallery Timeline:** galeri kronologis semua foto bukti workout (bisa difilter per bulan/tahun untuk melihat progres fisik).
- **Goals & Progress Tracking:**
  - Grafik tren berat badan (*7-day rolling average* vs target berat badan).
  - **Strength Milestones:** daftar target PR angkatan (misal Bench Press 100 kg, Squat 140 kg) dengan progress bar otomatis dari riwayat latihan.

### 4.5 `✦ Ask Ascend` — Contextual AI Drawer
- Slide-up drawer yang diakses dari ikon header (tidak menambah tab bawah baru).
- Mengirim **Compact Context Snapshot (~200 token)** secara otomatis (profil tubuh, goal aktif, sisa macro hari ini, % Muscle Map minggu ini, dan ringkasan 3 workout terakhir).
- Menyediakan *quick prompts* siap klik (ide makan malam sesuai sisa protein/kalori, review progres mingguan, alternatif latihan saat sendi tidak nyaman, dan generator routine yang bisa langsung di-**Save to Routines**).

### 4.6 Integrasi & Settings
- **Gemini AI Engine (BYOK + Auto-Detect Model):**
  - User memasukkan **Gemini API Key** akun Google sendiri (disimpan terenkripsi di database Laravel).
  - Aplikasi otomatis memanggil `GET /v1beta/models` (0 token) untuk membaca model yang benar-benar tersedia & aktif di akun Google user.
  - **Dual-Model Routing Otomatis:**
    - *Slot Food Vision (Scan Foto Detail):* memilih model vision paling akurat yang tersedia di akun user (prioritas `gemini-4-hydrogen` / model vision terbaik → fallback ke `Flash` / `Flash-Lite` jika terbatas tier akun). Gambar di-resize optimal (`max 1024px`) sebelum dikirim.
    - *Slot Assistant & Insights (Chat Hemat):* memilih model **Flash-Lite** termurah & paling efisien yang tersedia di akun user (`gemini-2.5-flash-lite` / `gemini-3.5-flash-lite`) dengan `maxOutputTokens` terukur dan caching lokal untuk *1-Line Insight*.
  - Dilengkapi dropdown manual (hanya menampilkan model aktif milik user), tombol **Test Connection**, dan indikator estimasi pemakaian token bulanan.
- **Strava Two-Way Sync (OAuth 2.0):**
  - Koneksi 1-klik *"Connect Strava"* di Settings (mendukung hingga 10 atlet teman via self-service tier Strava tanpa review).
  - *Ascend → Strava:* toggle auto-post atau 1-klik share sesi gym sebagai `WeightTraining` lengkap dengan tonase & PR.
  - *Strava → Ascend:* sinkronisasi aktivitas cardio (Run, Ride, Walk, Swim, dll.) ke **Calendar** + toggle penambahan *Active Calories* ke tab **Fuel**.

---

## 5. Arsitektur Teknis & Deployment (`ascend.bhareswara.site`)

| Lapisan | Teknologi | Catatan Implementasi |
| :--- | :--- | :--- |
| **Backend** | Laravel 11/12 (PHP 8.3+) | Eloquent ORM, Policies, Encrypted Casts, Scheduler & Queues |
| **Frontend** | Inertia.js + React + TypeScript | SPA feel tanpa reload (rest timer & state tetap hidup antar tab) |
| **Styling** | Tailwind CSS | Custom Obsidian Monochrome tokens & responsive mobile-first |
| **PWA** | `vite-plugin-pwa` | Manifest, Service Worker, Add-to-Home-Screen iOS/Android |
| **Database** | MySQL 8 / PostgreSQL | Relasional, terindeks pada `(user_id, date)` untuk query Calendar & Muscle Map cepat |
| **Auth** | Laravel Socialite (Google) + Breeze/Fortify | OAuth Google + Email fallback + Onboarding middleware |
| **Storage** | Laravel Storage (Local / Cloudflare R2 / S3) | Menyimpan Workout Proof Photos & opsional thumbnail Food Scan |
| **AI Proxy** | Laravel HTTP Client → Gemini API | API key terdekripsi hanya di server saat request; tidak terekspos di client |
| **Hosting** | `https://ascend.bhareswara.site` | **Wajib HTTPS (SSL)** untuk akses kamera HP, PWA install, Google & Strava OAuth |

---

## 6. Gambaran Skema Database Inti

- **`users` & `user_profiles`:** identitas Google/Email, gender, DOB, tinggi, berat awal, aktivitas, goal mode (`cut|bulk|recomp|maintain`), target kalori, macro split, target air, `onboarding_completed_at`.
- **`user_integrations`:** `gemini_api_key` *(encrypted)*, `gemini_vision_model`, `gemini_chat_model`, `strava_athlete_id`, `strava_access_token` *(encrypted)*, `strava_refresh_token` *(encrypted)*, `strava_expires_at`, toggle preferensi Strava.
- **`exercises`:** library latihan + pemetaan `primary_muscle` & `secondary_muscles` (JSON array) untuk kalkulasi Muscle Map.
- **`routines` & `routine_exercises`:** template latihan user beserta target set/rep.
- **`workouts`, `workout_sets` & `workout_photos`:** sesi latihan, log set (`weight_kg`, `reps`, `set_type`, `rpe`, `is_pr`, `estimated_1rm`), foto bukti (`path`, `caption`, `is_private`), dan `strava_activity_id`.
- **`meal_logs`, `meal_log_items` & `saved_meals`:** catatan makan harian (`source`: `manual|ai_photo|ai_text|preset`), rincian item & gramasi, serta kolom/JSON **detail gizi lengkap** (makro, serat, gula, profil lemak, kolesterol, elektrolit, vitamin, mineral).
- **`hydration_logs` & `weight_logs`:** catatan air minum (`ml`) dan berat badan harian (`kg`).
- **`strength_goals` & `muscle_volume_targets`:** target PR per latihan dan target set mingguan per kelompok otot.
- **`strava_activities`:** cache aktivitas cardio yang ditarik dari Strava (`type`, `distance_m`, `duration_sec`, `calories`, `started_at`).
- **`ai_insights_cache`:** cache *1-Line Insight* per user per hari untuk mencegah pemborosan token.

---

## 7. Daftar Deliverable UI/UX di Figma (Fase 1)

Sebelum masuk ke pengembangan Laravel, seluruh antarmuka akan didesain terlebih dahulu di Figma:
1. **Sheet 0 — Brand, Logo `A` (3 Variasi) & Obsidian Design System**
2. **Screen 1 — Splash & Sign-In (`Continue with Google`)**
3. **Screen 2 — Mandatory Body Onboarding (3-Step Flow)**
4. **Screen 3 — Today (Command Center)**
5. **Screen 4 — Train (Workout Hub & Routines)**
6. **Screen 5 — Active Workout Logger + Finish & Proof Photo Card**
7. **Screen 6 — Fuel (Macro Overview & Full Nutrition Breakdown)**
8. **Screen 7 — AI Snap-to-Macro (Photo Scan & Editable Review Sheet)**
9. **Screen 8 — Ascend Analytics (Interactive Muscle Map % + Calendar Week/Month/Year/All-Time + Proof Gallery)**
10. **Screen 9 — Goals, Settings (Gemini BYOK Dual-Model + Strava Sync) & `✦ Ask Ascend` Drawer**

---

## 8. Roadmap Eksekusi

| Fase | Fokus Pekerjaan | Output Utama |
| :--- | :--- | :--- |
| **Fase 1** | Brand & UI/UX Design | Logo `A` + 10 layar lengkap & Design System di Figma |
| **Fase 2** | Fondasi Aplikasi | Setup Laravel + Inertia React + Tailwind + PWA + Google Auth + Body Onboarding |
| **Fase 3** | Modul Train | Routine builder, Active Logger, Rest Timer, PR/1RM, Workout Proof Photo & Share Card |
| **Fase 4** | Modul Fuel & AI | Manual/Saved Meals, Hydration, Gemini BYOK auto-detect, Snap-to-Macro gizi lengkap |
| **Fase 5** | Modul Ascend & Goals | SVG Muscle Map (%), Calendar (Week/Month/Year/All-Time), Proof Gallery, Weight & PR Goals |
| **Fase 6** | AI Drawer, Strava & Launch | `✦ Ask Ascend` Drawer, Strava Two-Way Sync, QA & Deploy ke `ascend.bhareswara.site` |
