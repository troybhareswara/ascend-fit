# Deploying Ascend to `https://ascend.bhareswara.site`

## 1. Server Requirements
- **PHP 8.3+** (`pdo_mysql` or `pdo_sqlite`, `mbstring`, `openssl`, `curl`, `fileinfo`, `gd`/`imagick`)
- **Composer 2.x** & **Node.js 20+** (for building Vite assets)
- **HTTPS / SSL** enabled on `ascend.bhareswara.site` (required by mobile browsers for Camera API, GPS Geolocation, Google OAuth, and PWA installation)
- Recommended PHP upload settings in `php.ini` / Nginx:
  - `upload_max_filesize = 16M`
  - `post_max_size = 20M`
  - `client_max_body_size 20M;` (Nginx)

## 2. Production `.env` Checklist
Copy `.env.example` to `.env` on the server and set:

```dotenv
APP_NAME=Ascend
APP_ENV=production
APP_KEY=                # Run: php artisan key:generate
APP_DEBUG=false
APP_URL=https://ascend.bhareswara.site
APP_TIMEZONE=Asia/Makassar

DB_CONNECTION=mysql     # Or sqlite with persistent volume
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=ascend
DB_USERNAME=ascend_user
DB_PASSWORD=your_strong_password

SESSION_DRIVER=database
SESSION_LIFETIME=10080
SESSION_SECURE_COOKIE=true
CACHE_STORE=database
QUEUE_CONNECTION=database
FILESYSTEM_DISK=public

GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret
GOOGLE_REDIRECT_URI="${APP_URL}/auth/google/callback"

# Leave empty for open access, or restrict to yourself & friends:
ASCEND_ALLOWED_EMAILS="you@gmail.com,friend1@gmail.com"
```

## 3. Google Cloud Console (OAuth)
In **Google Auth Platform → Clients → Web client**:
1. **Authorized JavaScript origins:** add `https://ascend.bhareswara.site`
2. **Authorized redirect URIs:** add `https://ascend.bhareswara.site/auth/google/callback`
3. In **Audience**, either click **Publish App** (for all friends) or add friends' Gmail addresses under **Test users**.

## 4. Build & Deploy Commands
Run on the server inside the project directory:

```bash
composer install --no-dev --optimize-autoloader
npm ci && npm run build
php artisan migrate --force
php artisan db:seed --class=AscendExerciseSeeder --force
php artisan storage:link
php artisan optimize
```

Set writable permissions on `storage/` and `bootstrap/cache/` for your web user (e.g., `www-data`).
Point your web server document root to **`public/`**.

## 5. Post-Deploy Verification
- `GET https://ascend.bhareswara.site/up` returns `200 OK`
- Google OAuth sign-in redirects cleanly over HTTPS and lands on `/onboarding` (or `/today`)
- `POST /auth/demo` returns `403` in production and the demo button is hidden on `/login`
- Camera scan (`/fuel`), Proof Photo upload (`/train`), and GPS Run Tracker (`/train/run`) prompt for permission cleanly over HTTPS
- Installable as a standalone PWA via **Add to Home Screen** on iOS Safari & Android Chrome
