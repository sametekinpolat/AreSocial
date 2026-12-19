@echo off
rem One click: builds a signed staging APK into apps\mobile\dist (#249).
rem See "Android builds" in docs\deployment.md for the one-time key setup.
cd /d "%~dp0.."
node scripts\build-apk.mjs %*
echo.
pause
