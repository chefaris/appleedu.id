@echo off
title AppleEdu Local Runner
echo ========================================================
echo           Starting AppleEdu Local Environment           
echo ========================================================

:: 1. Start MySQL if not running
netstat -ano | findstr :3306 >nul
if %errorlevel% neq 0 (
    echo [1/3] Menjalankan MySQL...
    start "" /B "C:\xampp\mysql\bin\mysqld.exe" --defaults-file="C:\xampp\mysql\bin\my.ini" --standalone
    timeout /t 3 /nobreak >nul
) else (
    echo [1/3] MySQL sudah aktif di port 3306.
)

:: 2. Start Backend
echo [2/3] Menjalankan Backend (Laravel) di port 8000...
start "AppleEdu - Backend (Port 8000)" /D "%~dp0source\backend" cmd /k php artisan serve --host=127.0.0.1 --port=8000

:: 3. Start Frontend
echo [3/3] Menjalankan Frontend (Vite) di port 5173...
start "AppleEdu - Frontend (Port 5173)" /D "%~dp0source\frontend" cmd /k npm run dev

:: Open Browser to School Portal
timeout /t 3 /nobreak >nul
start http://pratama.localhost:5173

echo.
echo ========================================================
echo  AppleEdu berhasil dijalankan!
echo  Portal Sekolah (Pratama) : http://pratama.localhost:5173
echo  Portal Superadmin         : http://localhost:5173
echo  Backend API               : http://127.0.0.1:8000
echo ========================================================
pause
