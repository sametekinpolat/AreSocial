@echo off
rem One click: installs the newest staging APK from apps\mobile\dist\release
rem (--dev: the newest dev app from apps\mobile\dist\dev) on a phone
rem connected over USB (#249). Add --replace if the phone has a build signed
rem with another key. See "Android builds" in docs\deployment.md.
cd /d "%~dp0.."
node scripts\install-apk.mjs %*
echo.
pause
