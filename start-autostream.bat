@echo off
rem The 24/7 stream on the home PC (tools/stream/README-STREAM.md, "Avtostrim"): the stream studio minimized, the game
rem playing itself (?bot) in a Chrome window of its own, then OBS going live by itself (or Streamlabs: one click).
rem Put a shortcut to this file into shell:startup (Win+R, shell:startup): every logon, every restart starts the stream.
rem Run it once a logon: a second run opens a second game window.
cd /d "%~dp0"

rem ---------- what to change ----------
set "GAME=https://fable.mid.now/?bot"
rem the program that streams: obs, streamlabs or none
set "STREAMER=obs"
rem app: a window of 1920x1080 (OBS "Window Capture"); kiosk: the whole screen
set "CHROME_MODE=app"
rem the bot's own Chrome profile (its guest key and level stay between restarts); never your own profile
set "BOT_PROFILE=%LOCALAPPDATA%\GrapelzBot\chrome"
rem seconds the game gets to load before the stream goes live
set "WARMUP=40"

rem ---------- 1. the studio (the overlay and the chat's ideas), minimized ----------
rem (errors go by goto, not by blocks in brackets: a path with a bracket in it would break a block)
where node > nul 2>&1
if not errorlevel 1 goto node_ok
echo Node.js is not installed: https://nodejs.org - the LTS one, then run this file again.
pause
exit /b 1
:node_ok
curl -s -o nul http://127.0.0.1:8093/overlay.json
if errorlevel 1 start "Grapelz studio" /min cmd /c "node tools\stream\studio.js"
set /a TRIES=0
:studio_wait
curl -s -o nul http://127.0.0.1:8093/overlay.json
if not errorlevel 1 goto studio_ok
set /a TRIES+=1
if %TRIES% geq 30 goto studio_late
timeout /t 1 /nobreak > nul
goto studio_wait
:studio_late
echo The studio does not answer: see tools\stream\data\studio.log
:studio_ok
echo Studio: http://127.0.0.1:8093/studio

rem ---------- 2. the internet (after a power cut the router comes up later than the PC) ----------
set /a TRIES=0
:net_wait
curl -s -o nul --max-time 10 "%GAME%"
if not errorlevel 1 goto net_ok
set /a TRIES+=1
if %TRIES% geq 60 goto net_ok
echo Waiting for the internet...
timeout /t 5 /nobreak > nul
goto net_wait
:net_ok

rem ---------- 3. the game on autopilot, in Chrome with the GPU, never put to sleep in the background ----------
set "CHROME=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" set "CHROME=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" set "CHROME=%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe"
if exist "%CHROME%" goto chrome_found
echo Google Chrome is not found: install it from https://www.google.com/chrome
pause
exit /b 1
:chrome_found
set "FLAGS=--user-data-dir="%BOT_PROFILE%" --no-first-run --no-default-browser-check --hide-crash-restore-bubble --disable-session-crashed-bubble --disable-background-timer-throttling --disable-backgrounding-occluded-windows --disable-renderer-backgrounding --disable-features=CalculateNativeWinOcclusion --autoplay-policy=no-user-gesture-required --ignore-gpu-blocklist --enable-gpu-rasterization"
if /i "%CHROME_MODE%"=="kiosk" goto chrome_kiosk
start "" "%CHROME%" %FLAGS% --window-position=0,0 --window-size=1920,1080 --app="%GAME%"
goto chrome_ok
:chrome_kiosk
start "" "%CHROME%" %FLAGS% --kiosk "%GAME%"
:chrome_ok
echo Game: %GAME%
timeout /t %WARMUP% /nobreak > nul

rem ---------- 4. the stream ----------
if /i "%STREAMER%"=="obs" goto obs
if /i "%STREAMER%"=="streamlabs" goto streamlabs
goto done

:obs
set "OBS_DIR=%ProgramFiles%\obs-studio\bin\64bit"
if exist "%OBS_DIR%\obs64.exe" goto obs_found
echo OBS is not found: %OBS_DIR%
pause
exit /b 1
:obs_found
rem (OBS 32 asks "run in safe mode?" after a power cut, and waits for a click: its crash mark is taken away first)
if exist "%APPDATA%\obs-studio\.sentinel" rmdir /s /q "%APPDATA%\obs-studio\.sentinel"
start "" /d "%OBS_DIR%" obs64.exe --startstreaming --minimize-to-tray --disable-updater --disable-missing-files-check
echo OBS: going live.
goto done

:streamlabs
set "SLOBS=%ProgramFiles%\Streamlabs OBS\Streamlabs OBS.exe"
if not exist "%SLOBS%" set "SLOBS=%LOCALAPPDATA%\Programs\Streamlabs OBS\Streamlabs OBS.exe"
if exist "%SLOBS%" goto slobs_found
echo Streamlabs Desktop is not found: start it yourself.
pause
exit /b 1
:slobs_found
start "" "%SLOBS%"
echo Streamlabs cannot go live by itself: press "Go Live" in it once, through Parsec.
timeout /t 60 > nul
goto :eof

:done
timeout /t 10 > nul
