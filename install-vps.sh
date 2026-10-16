#!/usr/bin/env bash
set -Eeuo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

if [[ "$(id -u)" -eq 0 ]]; then
  SUDO=""
else
  SUDO="sudo"
fi

if ! command -v apt-get >/dev/null 2>&1; then
  echo "Script otomatis ini ditujukan untuk Ubuntu/Debian berbasis apt."
  exit 1
fi

DOMAIN="${1:-}"
EMAIL="${2:-}"

if [[ -z "$DOMAIN" ]]; then
  read -rp "Domain dasar tenant (contoh: appleedu.id; perlu DNS wildcard *.domain): " DOMAIN
fi
if [[ -z "$EMAIL" ]]; then
  read -rp "Email administrator/Let's Encrypt: " EMAIL
fi

if [[ ! "$DOMAIN" =~ ^([A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?\.)+[A-Za-z]{2,63}$ ]]; then
  echo "Domain harus berupa FQDN yang valid, misalnya appleedu.id."
  exit 1
fi
if [[ ! "$EMAIL" =~ ^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$ ]]; then
  echo "Alamat email administrator/Let's Encrypt tidak valid."
  exit 1
fi

APP_PORT="${APP_PORT:-}"
SUPERADMIN_DOMAIN="admin.$DOMAIN"
LETSENCRYPT_LIVE="/etc/letsencrypt/live/$DOMAIN"
NGINX_SITE="/etc/nginx/sites-available/appleedu"

if [[ -z "$APP_PORT" && -f .env.production ]]; then
  APP_PORT="$(grep '^APP_PORT=' .env.production | cut -d= -f2- | tr -d '\r' || true)"
fi
APP_PORT="${APP_PORT:-8080}"
if [[ ! "$APP_PORT" =~ ^[1-9][0-9]{0,4}$ ]] || (( APP_PORT > 65535 )); then
  echo "APP_PORT harus berupa port TCP antara 1 dan 65535."
  exit 1
fi

set_env() {
  local key="$1" value="$2" file="$3"
  if grep -qE "^${key}=" "$file"; then
    sed -i "s|^${key}=.*|${key}=${value}|" "$file"
  else
    printf '%s=%s\n' "$key" "$value" >> "$file"
  fi
}

echo "==> [1/10] Menyiapkan paket sistem"
$SUDO apt-get update
$SUDO apt-get install -y ca-certificates curl gnupg nginx openssl certbot python3-certbot-dns-cloudflare

if ! command -v docker >/dev/null 2>&1 || ! docker compose version >/dev/null 2>&1; then
  echo "==> [2/10] Menginstal Docker Engine dari repository resmi Docker"
  $SUDO install -m 0755 -d /etc/apt/keyrings
  $SUDO curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
  $SUDO chmod a+r /etc/apt/keyrings/docker.asc
  . /etc/os-release
  CODENAME="${UBUNTU_CODENAME:-${VERSION_CODENAME:-}}"
  if [[ -z "$CODENAME" ]]; then
    echo "Tidak dapat menentukan codename Ubuntu. Instal Docker manual lalu jalankan script lagi."
    exit 1
  fi
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $CODENAME stable" | $SUDO tee /etc/apt/sources.list.d/docker.list >/dev/null
  $SUDO apt-get update
  $SUDO apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
else
  echo "==> [2/10] Docker sudah tersedia"
fi

$SUDO systemctl enable --now docker

if command -v ss >/dev/null 2>&1 && $SUDO ss -ltnH "sport = :$APP_PORT" | grep -q .; then
  echo "Port $APP_PORT sudah digunakan. Pilih port loopback lain pada .env.production atau environment APP_PORT."
  exit 1
fi

if command -v nginx >/dev/null 2>&1; then
  if ! NGINX_CONFIG="$($SUDO nginx -T 2>/dev/null)"; then
    echo "Tidak dapat memeriksa konfigurasi Nginx yang aktif; hentikan instalasi sebelum mengubah host."
    exit 1
  fi
  if printf '%s\n' "$NGINX_CONFIG" | awk -v port="$APP_PORT" '
    /^# configuration file / {
      skip = index($0, "/sites-enabled/appleedu:") > 0
      next
    }
    !skip && $0 ~ "proxy_pass[[:space:]]+http://(127[.]0[.]0[.]1|localhost):" port "([/;[:space:]]|$)" { found = 1 }
    END { exit found ? 0 : 1 }
  '; then
    echo "Port $APP_PORT sudah menjadi upstream Nginx site lain. Pilih APP_PORT yang tidak digunakan."
    exit 1
  fi
fi

if [[ ! -f .env.production ]]; then
  cp .env.production.example .env.production
fi
chmod 600 .env.production

DB_PASS="$(openssl rand -hex 24)"
REDIS_PASS="$(openssl rand -hex 24)"
APP_KEY="base64:$(openssl rand -base64 32 | tr -d '\n')"

# Jika password sudah pernah dikustomisasi, jangan timpa pada rerun.
CURRENT_DB_PASS="$(grep '^DB_PASSWORD=' .env.production | cut -d= -f2- || true)"
CURRENT_REDIS_PASS="$(grep '^REDIS_PASSWORD=' .env.production | cut -d= -f2- || true)"
CURRENT_APP_KEY="$(grep '^APP_KEY=' .env.production | cut -d= -f2- || true)"
[[ -n "$CURRENT_DB_PASS" && "$CURRENT_DB_PASS" != CHANGE_ME_DB_PASSWORD ]] || set_env DB_PASSWORD "$DB_PASS" .env.production
[[ -n "$CURRENT_REDIS_PASS" && "$CURRENT_REDIS_PASS" != CHANGE_ME_REDIS_PASSWORD ]] || set_env REDIS_PASSWORD "$REDIS_PASS" .env.production
[[ -n "$CURRENT_APP_KEY" ]] || set_env APP_KEY "$APP_KEY" .env.production

set_env APP_URL "https://$DOMAIN" .env.production
set_env APP_PORT "$APP_PORT" .env.production
set_env SESSION_DOMAIN "" .env.production
set_env SANCTUM_STATEFUL_DOMAINS "$DOMAIN,$SUPERADMIN_DOMAIN,*.$DOMAIN" .env.production
set_env CORS_ALLOWED_ORIGINS "https://$DOMAIN,https://$SUPERADMIN_DOMAIN" .env.production
set_env APP_DOMAIN "$DOMAIN" .env.production
set_env TENANCY_ROOT_DOMAIN "$DOMAIN" .env.production
set_env TENANCY_CENTRAL_DOMAINS "$DOMAIN,$SUPERADMIN_DOMAIN" .env.production
set_env LETSENCRYPT_EMAIL "$EMAIL" .env.production
set_env APP_ENV production .env.production
set_env APP_DEBUG false .env.production
set_env SESSION_SECURE_COOKIE true .env.production

# Validate Compose before making changes.
echo "==> [3/10] Memvalidasi Docker Compose"
$SUDO docker compose --env-file .env.production -f docker-compose.production.yml config >/dev/null

echo "==> [4/10] Membangun image appleEdu production"
$SUDO docker compose --env-file .env.production -f docker-compose.production.yml build --pull

echo "==> [5/10] Menyalakan PostgreSQL dan Redis"
$SUDO docker compose --env-file .env.production -f docker-compose.production.yml up -d db redis

# Wait until database is healthy.
for i in $(seq 1 60); do
  STATUS="$($SUDO docker compose --env-file .env.production -f docker-compose.production.yml ps --format json db 2>/dev/null | grep -o '"Health":"[^"]*"' | head -1 | cut -d'"' -f4 || true)"
  [[ "$STATUS" == "healthy" ]] && break
  sleep 2
done

echo "==> [6/10] Menjalankan migration central dan menyiapkan paket"
$SUDO docker compose --env-file .env.production -f docker-compose.production.yml run --rm backend php artisan migrate --force
$SUDO docker compose --env-file .env.production -f docker-compose.production.yml run --rm backend php artisan db:seed --class="Database\Seeders\CentralDatabaseSeeder" --force

echo "==> [7/10] Menyalakan aplikasi"
$SUDO docker compose --env-file .env.production -f docker-compose.production.yml up -d

# Host Nginx points to container frontend bound on localhost only.
echo "==> [8/10] Menyiapkan Nginx host"
if $SUDO test -s "$LETSENCRYPT_LIVE/fullchain.pem" && $SUDO test -s "$LETSENCRYPT_LIVE/privkey.pem"; then
  NGINX_TEMPLATE="docker/nginx-host-ssl.conf.template"
else
  NGINX_TEMPLATE="docker/nginx-host.conf.template"
fi
sed -e "s/__DOMAIN__/$DOMAIN/g" -e "s/__APP_PORT__/$APP_PORT/g" "$NGINX_TEMPLATE" | $SUDO tee "$NGINX_SITE" >/dev/null
$SUDO ln -sfn "$NGINX_SITE" /etc/nginx/sites-enabled/appleedu
$SUDO nginx -t
$SUDO systemctl enable --now nginx
$SUDO systemctl reload nginx

# Firewall only when UFW exists. Never close SSH.
if command -v ufw >/dev/null 2>&1; then
  $SUDO ufw allow OpenSSH >/dev/null || true
  $SUDO ufw allow 'Nginx Full' >/dev/null || true
fi

echo "==> [9/10] Menyiapkan HTTPS Certbot"
INSTALL_SSL="$(grep '^INSTALL_SSL=' .env.production | cut -d= -f2- || true)"
if [[ "$INSTALL_SSL" == "true" ]]; then
  CLOUDFLARE_CREDENTIALS="/etc/letsencrypt/cloudflare.ini"
  $SUDO install -d -o root -g root -m 700 /etc/letsencrypt
  if ! $SUDO test -s "$CLOUDFLARE_CREDENTIALS"; then
    echo "Buat API Token Cloudflare dengan izin Zone:DNS:Edit hanya untuk zona $DOMAIN."
    read -rsp "Cloudflare API Token (input disembunyikan): " CLOUDFLARE_API_TOKEN
    echo
    [[ -n "$CLOUDFLARE_API_TOKEN" ]] || {
      echo "Cloudflare API Token wajib diisi saat INSTALL_SSL=true." >&2
      exit 1
    }
    printf 'dns_cloudflare_api_token = %s\n' "$CLOUDFLARE_API_TOKEN" \
      | $SUDO sh -c 'umask 077; cat > /etc/letsencrypt/cloudflare.ini'
    unset CLOUDFLARE_API_TOKEN
  fi
  $SUDO chown root:root "$CLOUDFLARE_CREDENTIALS"
  $SUDO chmod 600 "$CLOUDFLARE_CREDENTIALS"

  echo "Pastikan record A/AAAA untuk $DOMAIN dan *.$DOMAIN mengarah ke server ini."
  echo "Meminta sertifikat DNS-01 untuk root, wildcard tenant, dan $SUPERADMIN_DOMAIN."
  $SUDO certbot certonly \
    --dns-cloudflare \
    --dns-cloudflare-credentials "$CLOUDFLARE_CREDENTIALS" \
    --dns-cloudflare-propagation-seconds 60 \
    --cert-name "$DOMAIN" \
    --expand \
    -d "$DOMAIN" \
    -d "*.$DOMAIN" \
    -d "$SUPERADMIN_DOMAIN" \
    --non-interactive \
    --agree-tos \
    --email "$EMAIL"

  NGINX_TEMPLATE="docker/nginx-host-ssl.conf.template"
  sed -e "s/__DOMAIN__/$DOMAIN/g" -e "s/__APP_PORT__/$APP_PORT/g" "$NGINX_TEMPLATE" | $SUDO tee "$NGINX_SITE" >/dev/null
  $SUDO nginx -t
  $SUDO systemctl reload nginx

  $SUDO install -d -o root -g root -m 755 /etc/letsencrypt/renewal-hooks/deploy
  $SUDO tee /etc/letsencrypt/renewal-hooks/deploy/reload-nginx >/dev/null <<'HOOK'
#!/bin/sh
set -eu
/usr/sbin/nginx -t
/bin/systemctl reload nginx
HOOK
  $SUDO chmod 755 /etc/letsencrypt/renewal-hooks/deploy/reload-nginx
  $SUDO systemctl enable --now certbot.timer
fi

echo "==> [10/10] Pemeriksaan akhir"
$SUDO docker compose --env-file .env.production -f docker-compose.production.yml ps
curl -fsS "http://127.0.0.1:$APP_PORT/api/v1/health" || true

echo
echo "============================================================"
echo " appleEdu V1.0 Stable berhasil dipasang"
echo "============================================================"
echo "Portal superadmin : https://$SUPERADMIN_DOMAIN/superadmin/login"
echo "Portal tenant     : https://{subdomain}.$DOMAIN/login"
echo "Folder : $ROOT_DIR"
echo
echo "LANGKAH WAJIB BERIKUTNYA:"
echo "  ./scripts/create-admin.sh  # membuat superadmin pusat"
if [[ "$INSTALL_SSL" == "true" ]]; then
  echo "  Verifikasi HTTPS root/admin/tenant dan uji perpanjangan dengan: sudo certbot renew --dry-run"
else
  echo "  INSTALL_SSL=false: siapkan TLS wildcard sebelum menerima login publik."
fi
echo
echo "Backup manual:"
echo "  ./scripts/backup.sh"
echo "Uji pemulihan pada staging:"
echo "  Jalankan hanya pada server staging dengan database clone, bukan pada server ini:"
echo "  DR_ENVIRONMENT=staging DR_SOURCE_DB=<database_staging> DR_TEST_DB=appleedu_dr_test DR_CONFIRM_QUIESCED=YES ./scripts/test-disaster-recovery.sh"
echo
echo "Status:"
echo "  docker compose --env-file .env.production -f docker-compose.production.yml ps"
