@echo off
setlocal
cd /d "%~dp0.."
where node >nul 2>nul
if errorlevel 1 (
  echo Install Node.js 24 with npm first: https://nodejs.org/
  pause
  exit /b 1
)
set "ELECTRON_CACHE=%CD%\.build-cache\electron"
set "electron_config_cache=%CD%\.build-cache\electron"
set "ELECTRON_BUILDER_CACHE=%CD%\.build-cache\electron-builder"
call npx --yes pnpm@11.25.0 install --frozen-lockfile
if errorlevel 1 exit /b 1
call npx --yes pnpm@11.25.0 run prepare:desktop
if errorlevel 1 exit /b 1
call npx --yes pnpm@11.25.0 test
if errorlevel 1 exit /b 1
call npx --yes pnpm@11.25.0 run build:win
if errorlevel 1 exit /b 1
echo Build complete. Installers and archives are in the release folder.
pause
