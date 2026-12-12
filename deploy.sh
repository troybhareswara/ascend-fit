#!/usr/bin/env bash
set -euo pipefail

# Auto-detect PHP 8.3+ binary (Hostinger SSH sometimes defaults `php` to an older version)
PHP_BIN=""
for candidate in \
  /opt/alt/php85/usr/bin/php \
  /opt/alt/php84/usr/bin/php \
  /opt/alt/php83/usr/bin/php \
  "$(command -v php8.5 2>/dev/null || true)" \
  "$(command -v php8.4 2>/dev/null || true)" \
  "$(command -v php8.3 2>/dev/null || true)" \
  "$(command -v php 2>/dev/null || true)"; do
  if [ -n "$candidate" ] && [ -x "$candidate" ]; then
    VER="$("$candidate" -r 'echo PHP_MAJOR_VERSION.".".PHP_MINOR_VERSION;' 2>/dev/null || echo '0.0')"
    if "$candidate" -r 'exit(version_compare(PHP_VERSION, "8.3.0", ">=") ? 0 : 1);' 2>/dev/null; then
      PHP_BIN="$candidate"
      echo "Using PHP $VER ($PHP_BIN)"
      break
    fi
  fi
done

if [ -z "$PHP_BIN" ]; then
  echo "ERROR: PHP 8.3+ not found on this server. Enable PHP 8.3/8.4 in Hostinger hPanel first."
  exit 1
fi

COMPOSER_BIN="$(command -v composer 2>/dev/null || command -v composer2 2>/dev/null || true)"
if [ -z "$COMPOSER_BIN" ]; then
  echo "ERROR: Composer not found in PATH."
  exit 1
fi

echo "==> Pulling latest code from Git..."
git pull origin main

echo "==> Installing production Composer dependencies..."
"$PHP_BIN" "$COMPOSER_BIN" install --no-dev --optimize-autoloader --no-interaction

if [ ! -f .env ]; then
  echo "ERROR: .env file not found! Copy .env.example to .env and fill in DB & Google OAuth credentials first."
  exit 1
fi

if ! grep -q '^APP_KEY=base64:' .env; then
  echo "==> Generating APP_KEY..."
  "$PHP_BIN" artisan key:generate --force
fi

if grep -q '^DB_CONNECTION=sqlite' .env && [ ! -f database/database.sqlite ]; then
  echo "==> Creating SQLite database file..."
  mkdir -p database
  touch database/database.sqlite
  chmod 664 database/database.sqlite
fi

echo "==> Running migrations & seeding exercise library..."
"$PHP_BIN" artisan migrate --force
"$PHP_BIN" artisan db:seed --class=AscendExerciseSeeder --force

echo "==> Linking storage & caching production config/routes/views..."
"$PHP_BIN" artisan storage:link || true
"$PHP_BIN" artisan optimize

echo "==> Setting writable permissions on storage & bootstrap/cache..."
chmod -R 775 storage bootstrap/cache

echo ""
echo "Ascend deployment complete! Verify: https://ascend.bhareswara.site/up"
