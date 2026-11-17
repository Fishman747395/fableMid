@echo off
rem The game on the OLD world (Mid-City, Warsaw, the street's traffic and police): the same server with MAP=world,
rem then the page. The island is the default (start.bat); the old map is kept behind this switch.
rem Alone: http://localhost:8092   Online, two windows: http://localhost:8092/?online
cd /d "%~dp0"
set MAP=world
start "" http://localhost:8092
node serve.js
