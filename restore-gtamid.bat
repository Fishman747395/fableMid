@echo off
rem GTA MID runs again at gta.mid.now; the service of GtaMidFable is stopped (deploy\deploy.ps1 -Mode restore)
cd /d "%~dp0"
title GTA MID back in its place
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0deploy\deploy.ps1" -Mode restore
echo.
pause
