@echo off
rem Brings what Higgsfield made (tools\hf\manifest.json) into tools\hf\raw and keeps waiting for more.
cd /d "%~dp0"
node tools\hf\fetch.mjs --watch
pause
