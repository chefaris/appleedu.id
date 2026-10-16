#!/usr/bin/env bash
set -Eeuo pipefail
source "$(dirname "$0")/common.sh"
need_env
cd "$ROOT_DIR"

MAINTENANCE_ENABLED=0
finish_update() {
  local exit_code=$?
  if [[ "$MAINTENANCE_ENABLED" == 1 ]]; then
    compose exec -T backend php artisan up || {
      echo "ERROR: Update gagal dan maintenance mode tidak dapat dinonaktifkan." >&2
      exit_code=1
    }
  fi
  exit "$exit_code"
}
trap finish_update EXIT

compose exec -T backend php artisan down --retry=60
MAINTENANCE_ENABLED=1
./scripts/backup.sh --keep-maintenance
compose build --pull backend frontend
compose run --rm backend php artisan migrate --force
compose run --rm backend php artisan tenants:migrate --force
compose up -d
compose exec -T backend php artisan config:cache
compose exec -T backend php artisan view:cache
compose exec -T backend php artisan up
MAINTENANCE_ENABLED=0
compose ps

echo "Update appleEdu selesai."
