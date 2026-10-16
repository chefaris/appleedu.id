#!/usr/bin/env bash
set -Eeuo pipefail
source "$(dirname "$0")/common.sh"
need_env
cd "$ROOT_DIR"

BACKUP_DIR="${1:-}"
if [[ -z "$BACKUP_DIR" ]]; then
  echo "Penggunaan: ./scripts/restore.sh backups/YYYYMMDD-HHMMSS"
  exit 1
fi
BACKUP_DIR="$(cd "$BACKUP_DIR" && pwd)"

[[ -f "$BACKUP_DIR/database.sql.gz" ]] || { echo "database.sql.gz tidak ditemukan"; exit 1; }
[[ -f "$BACKUP_DIR/tenants.tsv" && -d "$BACKUP_DIR/tenants" ]] || {
  echo "ERROR: Backup tidak memiliki manifest dan dump database tenant. Restore penuh dibatalkan." >&2
  exit 1
}

[[ -f "$BACKUP_DIR/SHA256SUMS" ]] || {
  echo "ERROR: SHA256SUMS tidak ditemukan; backup tidak dapat diverifikasi." >&2
  exit 1
}
(cd "$BACKUP_DIR" && sha256sum -c SHA256SUMS)
gzip -t "$BACKUP_DIR/database.sql.gz"

DB_USER="$(grep '^DB_USERNAME=' "$ENV_FILE" | cut -d= -f2-)"
DB_NAME="$(grep '^DB_DATABASE=' "$ENV_FILE" | cut -d= -f2-)"
[[ -n "$DB_USER" && -n "$DB_NAME" ]] || {
  echo "ERROR: DB_USERNAME atau DB_DATABASE belum diatur." >&2
  exit 1
}
declare -A SEEN_DATABASES
SEEN_DATABASES["$DB_NAME"]=1
while IFS=$'\t' read -r tenant_id tenant_db; do
  [[ "$tenant_id" == tenant_id && "$tenant_db" == database_name ]] && continue
  [[ "$tenant_id" =~ ^[A-Za-z0-9_-]+$ ]] || {
    echo "ERROR: ID tenant tidak valid pada manifest." >&2
    exit 1
  }
  [[ "$tenant_db" =~ ^[A-Za-z0-9_][A-Za-z0-9_.-]{0,62}$ ]] || {
    echo "ERROR: Nama database tidak valid pada manifest." >&2
    exit 1
  }
  [[ -z "${SEEN_DATABASES[$tenant_db]+x}" ]] || {
    echo "ERROR: Manifest berisi nama database duplikat atau database pusat." >&2
    exit 1
  }
  SEEN_DATABASES["$tenant_db"]=1
  [[ -s "$BACKUP_DIR/tenants/$tenant_id.dump" ]] || {
    echo "ERROR: Dump tenant $tenant_id tidak ditemukan." >&2
    exit 1
  }
  compose exec -T db pg_restore --list < "$BACKUP_DIR/tenants/$tenant_id.dump" > /dev/null
done < "$BACKUP_DIR/tenants.tsv"

if [[ -f "$BACKUP_DIR/storage-app.tar.gz" ]]; then
  STORAGE_BACKUP="$BACKUP_DIR/storage-app.tar.gz"
else
  echo "ERROR: Arsip storage tidak ditemukan." >&2
  exit 1
fi
gzip -t "$STORAGE_BACKUP"

read -rp "Restore akan MENIMPA database pusat, semua tenant, dan storage saat ini. Ketik RESTORE untuk lanjut: " CONFIRM
[[ "$CONFIRM" == "RESTORE" ]] || { echo "Dibatalkan."; exit 1; }

MAINTENANCE_ENABLED=0
finish_restore() {
  local exit_code=$?
  if [[ "$MAINTENANCE_ENABLED" == 1 ]]; then
    compose exec -T backend php artisan up || {
      echo "ERROR: Restore gagal dan maintenance mode tidak dapat dinonaktifkan." >&2
      exit_code=1
    }
  fi
  exit "$exit_code"
}
trap finish_restore EXIT

compose exec -T backend php artisan down --retry=60
MAINTENANCE_ENABLED=1

echo "==> Restore database pusat"
gunzip -c "$BACKUP_DIR/database.sql.gz" | compose exec -T db psql -v ON_ERROR_STOP=1 -U "$DB_USER" -d "$DB_NAME"

while IFS=$'\t' read -r tenant_id tenant_db; do
  [[ "$tenant_id" == tenant_id && "$tenant_db" == database_name ]] && continue
  echo "==> Restore database tenant $tenant_id"
  compose exec -T db dropdb --if-exists -U "$DB_USER" "$tenant_db"
  compose exec -T db createdb -U "$DB_USER" -O "$DB_USER" "$tenant_db"
  compose exec -T db pg_restore --exit-on-error --no-owner --no-acl -U "$DB_USER" -d "$tenant_db" \
    < "$BACKUP_DIR/tenants/$tenant_id.dump"
done < "$BACKUP_DIR/tenants.tsv"

echo "==> Restore seluruh storage aplikasi"
gzip -dc "$STORAGE_BACKUP" | compose exec -T backend sh -lc \
  'find /var/www/html/storage/app -mindepth 1 -maxdepth 1 -exec rm -rf -- {} + && tar -xzf - --no-same-owner --no-same-permissions -C /var/www/html/storage/app && chown -R www-data:www-data /var/www/html/storage/app'

compose exec -T backend php artisan up
MAINTENANCE_ENABLED=0

echo "Restore seluruh database dan storage selesai. Migration sengaja tidak dijalankan; lakukan sebagai langkah upgrade terpisah setelah backup dan pemeriksaan versi."
