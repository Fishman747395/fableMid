@echo off
rem GtaMidFable to the server, in the place of GTA MID: gta.mid.now shows this game (deploy\deploy.ps1).
rem GTA MID is stopped, nothing of it is deleted. Back: restore-gtamid.bat
cd /d "%~dp0"
title GtaMidFable: deploy to the server (in the place of GTA MID)
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0deploy\deploy.ps1"
echo.
pause
