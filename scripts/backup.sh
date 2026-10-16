#!/usr/bin/env bash
set -Eeuo pipefail
source "$(dirname "$0")/common.sh"
need_env
cd "$ROOT_DIR"

STAMP="$(date +%Y%m%d-%H%M%S)"
BACKUP_ROOT="$ROOT_DIR/backups"
DEST="$BACKUP_ROOT/$STAMP"
STAGING_DIR="$BACKUP_ROOT/.incomplete-$STAMP"
KEEP_MAINTENANCE=0
if [[ "${1:-}" == "--keep-maintenance" ]]; then
  KEEP_MAINTENANCE=1
elif [[ "$#" -gt 0 ]]; then
  echo "Penggunaan: ./scripts/backup.sh [--keep-maintenance]" >&2
  exit 2
fi
mkdir -p "$BACKUP_ROOT"
chmod 700 "$BACKUP_ROOT"
[[ ! -e "$DEST" && ! -e "$STAGING_DIR" ]] || {
  echo "ERROR: Direktori backup untuk timestamp $STAMP sudah ada." >&2
  exit 1
}
mkdir "$STAGING_DIR"
chmod 700 "$STAGING_DIR"
MAINTENANCE_ENABLED=0

finish_backup() {
  local exit_code=$?
  if [[ "$MAINTENANCE_ENABLED" == 1 ]]; then
    compose exec -T backend php artisan up || {
      echo "ERROR: Backup gagal dan maintenance mode tidak dapat dinonaktifkan." >&2
      exit_code=1
    }
  fi
  if [[ "$exit_code" != 0 ]]; then
    rm -rf -- "$STAGING_DIR"
  fi
  exit "$exit_code"
}
trap finish_backup EXIT

DB_USER="$(grep '^DB_USERNAME=' "$ENV_FILE" | cut -d= -f2-)"
DB_NAME="$(grep '^DB_DATABASE=' "$ENV_FILE" | cut -d= -f2-)"
[[ -n "$DB_USER" && -n "$DB_NAME" ]] || {
  echo "ERROR: DB_USERNAME atau DB_DATABASE belum diatur." >&2
  exit 1
}

echo "==> Aktifkan maintenance mode agar tidak ada perubahan melalui portal selama backup"
compose exec -T backend php artisan down --retry=60
MAINTENANCE_ENABLED=1

echo "==> Backup database pusat"
compose exec -T db pg_dump -U "$DB_USER" -d "$DB_NAME" --clean --if-exists | gzip -9 > "$STAGING_DIR/database.sql.gz"
gzip -t "$STAGING_DIR/database.sql.gz"

echo "==> Daftar database tenant"
TENANTS="$(compose exec -T db psql -U "$DB_USER" -d "$DB_NAME" -At -F '|' -v ON_ERROR_STOP=1 \
  -c "SELECT id, COALESCE(NULLIF(tenancy_db_name, ''), database_name, ''), status FROM tenants ORDER BY id")"
mkdir "$STAGING_DIR/tenants"
printf 'tenant_id\tdatabase_name\n' > "$STAGING_DIR/tenants.tsv"
declare -A SEEN_DATABASES
SEEN_DATABASES["$DB_NAME"]=1
while IFS='|' read -r tenant_id tenant_db tenant_status; do
  [[ -n "$tenant_id" ]] || continue
  [[ "$tenant_id" =~ ^[A-Za-z0-9_-]+$ ]] || {
    echo "ERROR: ID tenant tidak aman untuk nama berkas backup." >&2
    exit 1
  }
  if [[ -z "$tenant_db" ]]; then
    if [[ "$tenant_status" =~ ^(trial|active|grace_period)$ ]]; then
      echo "ERROR: Tenant $tenant_id berstatus aktif tetapi belum memiliki nama database; backup dibatalkan." >&2
      exit 1
    fi
    continue
  fi
  [[ "$tenant_db" =~ ^[A-Za-z0-9_][A-Za-z0-9_.-]{0,62}$ ]] || {
    echo "ERROR: Nama database tenant tidak valid; backup dibatalkan." >&2
    exit 1
  }
  [[ -z "${SEEN_DATABASES[$tenant_db]+x}" ]] || {
    echo "ERROR: Nama database tenant duplikat atau sama dengan database pusat; backup dibatalkan." >&2
    exit 1
  }
  SEEN_DATABASES["$tenant_db"]=1

  echo "==> Backup database tenant $tenant_id"
  compose exec -T db pg_dump -U "$DB_USER" -d "$tenant_db" --format=custom --no-owner --no-acl \
    > "$STAGING_DIR/tenants/$tenant_id.dump"
  compose exec -T db pg_restore --list < "$STAGING_DIR/tenants/$tenant_id.dump" > /dev/null
  printf '%s\t%s\n' "$tenant_id" "$tenant_db" >> "$STAGING_DIR/tenants.tsv"
done <<< "$TENANTS"

echo "==> Backup seluruh storage aplikasi"
compose exec -T backend tar -czf - -C /var/www/html/storage/app . > "$STAGING_DIR/storage-app.tar.gz"
gzip -t "$STAGING_DIR/storage-app.tar.gz"

# Environment backups contain secrets; operators should store them in protected secret storage.
cp "$ENV_FILE" "$STAGING_DIR/env.production"
chmod 600 "$STAGING_DIR/env.production"

(cd "$STAGING_DIR" && find . -type f ! -name SHA256SUMS -print0 | sort -z | xargs -0 sha256sum > SHA256SUMS)
mv "$STAGING_DIR" "$DEST"
if [[ "$KEEP_MAINTENANCE" == 1 ]]; then
  MAINTENANCE_ENABLED=0
else
  compose exec -T backend php artisan up
  MAINTENANCE_ENABLED=0
fi

echo "Backup selesai: $DEST"
