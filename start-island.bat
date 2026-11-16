@echo off
rem The game on the island (the new world, not the default yet): the same server with MAP=island, then the page.
rem Alone: http://localhost:8092   Online, two windows: http://localhost:8092/?online
cd /d "%~dp0"
set MAP=island
start "" http://localhost:8092
node serve.js
