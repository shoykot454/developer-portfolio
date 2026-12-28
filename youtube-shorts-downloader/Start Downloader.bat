@echo off
title Video Downloader
cd /d "%~dp0"

rem ---- find Python: "python" or the "py" launcher ----
set "PY=python"
where python >nul 2>nul
if not errorlevel 1 goto have_python
set "PY=py"
where py >nul 2>nul
if not errorlevel 1 goto have_python
echo.
echo  Python was not found.
echo  Install it from https://www.python.org/downloads
echo  and tick "Add Python to PATH" during setup. Then run this file again.
echo.
pause
exit /b 1

:have_python
where ffmpeg >nul 2>nul
if not errorlevel 1 goto have_ffmpeg
echo.
echo  WARNING: ffmpeg was not found. Videos may download without sound and MP3 will not work.
echo  Fix: open Command Prompt and run:  winget install ffmpeg
echo.

:have_ffmpeg
rem ---- YouTube needs a JavaScript runtime (Deno) for full-quality downloads ----
set "PATH=%PATH%;%LOCALAPPDATA%\Microsoft\WinGet\Links;%USERPROFILE%\.deno\bin"
where deno >nul 2>nul
if not errorlevel 1 goto have_js
where node >nul 2>nul
if not errorlevel 1 goto have_js
echo  Installing Deno - YouTube needs it for HD downloads. This happens only once...
winget install --id DenoLand.Deno -e --silent --accept-source-agreements --accept-package-agreements >nul 2>nul
where deno >nul 2>nul
if not errorlevel 1 goto have_js
echo.
echo  WARNING: Deno could not be installed. YouTube may give lower quality.
echo  Fix: open Command Prompt and run:  winget install DenoLand.Deno
echo.

:have_js
rem ---- first run: install Flask and yt-dlp ----
%PY% -c "import flask, yt_dlp" >nul 2>nul
if not errorlevel 1 goto have_packages
echo  Installing the required packages, please wait...
%PY% -m pip install -r requirements.txt
if errorlevel 1 goto pip_failed

:have_packages
echo  Checking for yt-dlp updates...
%PY% -m pip install -U -q "yt-dlp[default]" >nul 2>nul

set "OPEN_BROWSER=1"
%PY% app.py
echo.
echo  The downloader has stopped. You can close this window.
pause
exit /b 0

:pip_failed
echo.
echo  Could not install the packages. Check your internet connection and try again.
pause
exit /b 1
