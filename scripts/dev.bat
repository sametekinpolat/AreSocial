@echo off
rem One click: starts web, worker and Expo to test the development branch on a
rem phone (#289). Options: --no-update, --build-client. See docs\monorepo.md.
cd /d "%~dp0.."
node scripts\dev.mjs %*
echo.
pause
