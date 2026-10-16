#!/usr/bin/env bash
set -Eeuo pipefail
umask 077

source "$(dirname "${BASH_SOURCE[0]}")/common.sh"
ENV_FILE="${DR_ENV_FILE:-$ENV_FILE}"
COMPOSE_FILE="${DR_COMPOSE_FILE:-$COMPOSE_FILE}"
need_env

DB_USER="$(grep '^DB_USERNAME=' "$ENV_FILE" | cut -d= -f2-)"
SOURCE_DB="${DR_SOURCE_DB:-}"
TEST_DB="${DR_TEST_DB:-}"
STORAGE_DIR="/var/www/html/storage/app"
WORK_DIR=""
RESTORE_DIR=""
TARGET_RESET=0
TARGET_CREATED=0
RESTORE_CREATED=0

die() {
  echo "ERROR: $*" >&2
  exit 1
}

[[ -n "$DB_USER" && -n "$SOURCE_DB" ]] || die "DB_USERNAME harus diatur di .env.production dan DR_SOURCE_DB harus diisi eksplisit."
[[ "$SOURCE_DB" =~ ^[A-Za-z0-9_][A-Za-z0-9_.-]{0,62}$ ]] || die "Nama database sumber tidak valid."
[[ "$TEST_DB" =~ ^[A-Za-z0-9_][A-Za-z0-9_]{0,49}_(dr_test|restore_test)$ ]] || {
  die "DR_TEST_DB wajib diisi dan berakhiran _dr_test atau _restore_test."
}
[[ "$SOURCE_DB" != "$TEST_DB" ]] || die "Database uji tidak boleh sama dengan database sumber."
[[ "${DR_ENVIRONMENT:-}" == "staging" ]] || die "Skrip ini hanya boleh dijalankan dengan DR_ENVIRONMENT=staging."
[[ "${DR_CONFIRM_QUIESCED:-}" == "YES" ]] || {
  die "Hentikan penulisan aplikasi/queue/scheduler terlebih dahulu, lalu set DR_CONFIRM_QUIESCED=YES."
}

for command_name in docker mktemp tar gzip sha256sum sort cmp wc tr; do
  command -v "$command_name" >/dev/null 2>&1 || die "Perintah $command_name tidak tersedia."
done

WORK_DIR="$(mktemp -d "${TMPDIR:-/tmp}/appleedu-dr-test.XXXXXXXX")"
chmod 700 "$WORK_DIR"
RESTORE_DIR="/tmp/appleedu-dr-restore-$(date +%s)-$$"
[[ "$RESTORE_DIR" =~ ^/tmp/appleedu-dr-restore-[0-9]+-[0-9]+$ ]] || die "Path uji internal tidak valid."

cleanup() {
  local exit_code=$?
  trap - EXIT

  if [[ "$TARGET_RESET" == 1 ]]; then
    if [[ "$TARGET_CREATED" == 1 ]]; then
      compose exec -T db dropdb --if-exists -U "$DB_USER" "$TEST_DB" || {
        echo "ERROR: Database uji $TEST_DB gagal dibersihkan." >&2
        exit_code=1
      }
    fi
  fi

  if [[ "$RESTORE_CREATED" == 1 ]]; then
    compose exec -T backend sh -lc "case '$RESTORE_DIR' in /tmp/appleedu-dr-restore-*) rm -rf -- '$RESTORE_DIR';; *) exit 1;; esac" || {
      echo "WARNING: Direktori uji di backend gagal dibersihkan: $RESTORE_DIR" >&2
      exit_code=1
    }
  fi

  if [[ -n "$WORK_DIR" && -d "$WORK_DIR" ]]; then
    rm -rf -- "$WORK_DIR"
  fi

  exit "$exit_code"
}
trap cleanup EXIT

echo "Sumber PostgreSQL : $SOURCE_DB"
echo "Database uji      : $TEST_DB (akan dihapus dan dibuang setelah tes)"
echo "Storage           : $STORAGE_DIR (sumber hanya dibaca)"
echo
read -r -p "Pastikan ini staging/clone, bukan production. Ketik RESET $TEST_DB untuk melanjutkan: " CONFIRM
[[ "$CONFIRM" == "RESET $TEST_DB" ]] || die "Konfirmasi tidak cocok; tidak ada database yang diubah."

echo "==> Memastikan database sumber dapat dibaca"
compose exec -T db psql -X -qAt -v ON_ERROR_STOP=1 -U "$DB_USER" -d "$SOURCE_DB" -c 'SELECT 1' >/dev/null

echo "==> Memeriksa akses storage oleh www-data"
compose exec -T backend sh -lc \
  "test -d '$STORAGE_DIR' && su -s /bin/sh www-data -c \"test -r '$STORAGE_DIR' && test -w '$STORAGE_DIR' && test -x '$STORAGE_DIR'\""

echo "==> Merekam integritas dasar data sumber"
COUNT_QUERY="$(compose exec -T db psql -X -qAt -v ON_ERROR_STOP=1 -U "$DB_USER" -d "$SOURCE_DB" -c \
  "SELECT string_agg(format('SELECT %L::text AS table_name, count(*)::bigint AS row_count FROM %I.%I', table_schema || '.' || table_name, table_schema, table_name), ' UNION ALL ' ORDER BY table_schema, table_name) FROM information_schema.tables WHERE table_schema NOT IN ('pg_catalog', 'information_schema') AND table_type = 'BASE TABLE'")"
COUNT_QUERY="${COUNT_QUERY//$'\r'/}"
[[ -n "$COUNT_QUERY" ]] || die "Database sumber tidak memiliki tabel aplikasi untuk diverifikasi."
compose exec -T db psql -X -qAt -F $'\t' -v ON_ERROR_STOP=1 -U "$DB_USER" -d "$SOURCE_DB" \
  -c "$COUNT_QUERY" | sort > "$WORK_DIR/source-row-counts.tsv"
SOURCE_TABLE_COUNT="$(wc -l < "$WORK_DIR/source-row-counts.tsv" | tr -d ' ')"
[[ "$SOURCE_TABLE_COUNT" -gt 0 ]] || die "Tidak ditemukan tabel aplikasi pada database sumber."

echo "==> Membuat dump PostgreSQL format custom"
compose exec -T db pg_dump -U "$DB_USER" -d "$SOURCE_DB" --format=custom --no-owner --no-acl \
  > "$WORK_DIR/database.dump"
[[ -s "$WORK_DIR/database.dump" ]] || die "Dump PostgreSQL kosong."
compose exec -T db pg_restore --list < "$WORK_DIR/database.dump" > "$WORK_DIR/dump-list.txt"

echo "==> Mengarsipkan storage/app"
compose exec -T backend sh -lc \
  "cd '$STORAGE_DIR' && find . -type f -print0 | sort -z | xargs -0 -r sha256sum" \
  > "$WORK_DIR/source-files.sha256"
compose exec -T backend tar -czf - -C "$STORAGE_DIR" . > "$WORK_DIR/storage-app.tar.gz"
gzip -t "$WORK_DIR/storage-app.tar.gz"

echo "==> Menghapus dan membuat ulang database uji terisolasi"
compose exec -T db dropdb --if-exists -U "$DB_USER" "$TEST_DB"
TARGET_RESET=1
compose exec -T db createdb -U "$DB_USER" -O "$DB_USER" "$TEST_DB"
TARGET_CREATED=1

echo "==> Memulihkan dump ke database uji"
compose exec -T db pg_restore --exit-on-error --no-owner --no-acl -U "$DB_USER" -d "$TEST_DB" \
  < "$WORK_DIR/database.dump"

echo "==> Membandingkan jumlah tabel dan baris"
compose exec -T db psql -X -qAt -F $'\t' -v ON_ERROR_STOP=1 -U "$DB_USER" -d "$TEST_DB" \
  -c "$COUNT_QUERY" | sort > "$WORK_DIR/restored-row-counts.tsv"
RESTORED_TABLE_COUNT="$(wc -l < "$WORK_DIR/restored-row-counts.tsv" | tr -d ' ')"
[[ "$SOURCE_TABLE_COUNT" == "$RESTORED_TABLE_COUNT" ]] || {
  die "Jumlah tabel berbeda: sumber=$SOURCE_TABLE_COUNT, hasil restore=$RESTORED_TABLE_COUNT."
}
cmp -s "$WORK_DIR/source-row-counts.tsv" "$WORK_DIR/restored-row-counts.tsv" || {
  diff -u "$WORK_DIR/source-row-counts.tsv" "$WORK_DIR/restored-row-counts.tsv" >&2 || true
  die "Jumlah baris per tabel berbeda setelah restore."
}

echo "==> Mengekstrak berkas ke direktori uji terpisah"
compose exec -T backend sh -lc "mkdir -m 700 '$RESTORE_DIR'"
RESTORE_CREATED=1
compose exec -T backend sh -lc \
  "tar -xzf - --no-same-owner --no-same-permissions -C '$RESTORE_DIR' && chown -R www-data:www-data '$RESTORE_DIR'" \
  < "$WORK_DIR/storage-app.tar.gz"
compose exec -T backend sh -lc \
  "cd '$RESTORE_DIR' && find . -type f -print0 | sort -z | xargs -0 -r sha256sum" \
  > "$WORK_DIR/restored-files.sha256"
cmp -s "$WORK_DIR/source-files.sha256" "$WORK_DIR/restored-files.sha256" || {
  diff -u "$WORK_DIR/source-files.sha256" "$WORK_DIR/restored-files.sha256" >&2 || true
  die "Isi berkas berbeda setelah ekstraksi."
}
compose exec -T backend sh -lc \
  "su -s /bin/sh www-data -c \"test -r '$RESTORE_DIR' && test -w '$RESTORE_DIR' && test -x '$RESTORE_DIR' && touch '$RESTORE_DIR/.dr-write-test'\" && test -f '$RESTORE_DIR/.dr-write-test' && rm -f '$RESTORE_DIR/.dr-write-test'"

echo
echo "PEMULIHAN BERHASIL"
echo "Tabel dan jumlah baris cocok: $SOURCE_TABLE_COUNT tabel."
echo "Checksum berkas cocok; pengguna www-data dapat membaca, menulis, dan menelusuri folder hasil ekstraksi."
echo "Database uji dan seluruh artefak sementara akan dihapus saat skrip selesai."
