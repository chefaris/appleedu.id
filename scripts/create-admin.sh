#!/usr/bin/env bash
set -Eeuo pipefail
source "$(dirname "$0")/common.sh"
need_env
cd "$ROOT_DIR"

compose run --rm backend php artisan appleedu:superadmin:create
