@echo off
rem The game on the island, said by name (MAP=island). The island is the default now: start.bat does the same.
rem Alone: http://localhost:8092   Online, two windows: http://localhost:8092/?online
cd /d "%~dp0"
set MAP=island
start "" http://localhost:8092
node serve.js
