@echo off
rem The stream studio (tools/stream/studio.js): the viewers' ideas, the overlay for Streamlabs, the owner's page.
cd /d "%~dp0"
start "" http://127.0.0.1:8093/studio
node tools\stream\studio.js
pause
