@echo off
rem The game in the browser: its own small server (node serve.js), then the page. The map is the island (the game's
rem world); the old world is kept: start-world.bat.
rem Alone: http://localhost:8092   Online, two windows: http://localhost:8092/?online
cd /d "%~dp0"
start "" http://localhost:8092
node serve.js
