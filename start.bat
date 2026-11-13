@echo off
rem The game in the browser: its own small server (node serve.js), then the page.
cd /d "%~dp0"
start "" http://localhost:8092
node serve.js
