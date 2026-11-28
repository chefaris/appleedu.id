@echo off
title Deploy AppleEdu ke VPS Staging (demo.appleedu.id)
echo ========================================================
echo       Deploying AppleEdu to VPS demo.appleedu.id        
echo ========================================================

:: 1. Kompres source lokal
echo [1/4] Mengompres folder source lokal...
tar --exclude="node_modules" --exclude="vendor" --exclude=".phpunit.result.cache" --exclude=".env" --exclude=".env.local" -czf update_source.tar.gz source
if %errorlevel% neq 0 (
    echo Gagal mengompres source.
    pause
    exit /b 1
)

:: 2. Upload ke VPS
echo [2/4] Mengunggah source ke VPS (157.20.233.22)...
scp update_source.tar.gz applewifi@157.20.233.22:/tmp/update_source.tar.gz
if %errorlevel% neq 0 (
    echo Gagal mengunggah file ke VPS. Pastikan koneksi internet aktif.
    del update_source.tar.gz
    pause
    exit /b 1
)
del update_source.tar.gz

:: 3. Ekstrak di VPS
echo [3/4] Mengekstrak source di /opt/appleedu-staging...
ssh applewifi@157.20.233.22 "tar -xzf /tmp/update_source.tar.gz -C /opt/appleedu-staging && rm -f /tmp/update_source.tar.gz"

:: 4. Build dan restart container di VPS
echo [4/4] Membangun ulang (rebuild) image dan migrasi database...
ssh applewifi@157.20.233.22 "cd /opt/appleedu-staging && docker compose --env-file .env.staging -f docker-compose.staging.yml build backend frontend && docker compose --env-file .env.staging -f docker-compose.staging.yml up -d && docker compose --env-file .env.staging -f docker-compose.staging.yml exec -T backend php artisan migrate --force && docker compose --env-file .env.staging -f docker-compose.staging.yml exec -T backend php artisan tenants:migrate --force && docker compose --env-file .env.staging -f docker-compose.staging.yml exec -T backend php artisan optimize:clear"

echo.
echo ========================================================
echo  Deploy ke https://demo.appleedu.id selesai!
echo ========================================================
pause
