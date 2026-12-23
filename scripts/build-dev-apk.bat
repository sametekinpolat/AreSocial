@echo off
rem One click: builds the dev app (AreSocial Dev) from the branch you're on,
rem into apps\mobile\dist\dev. Add --install to put it on the USB phone too.
rem Use it with the dev server's QR code: see the top of build-dev-apk.mjs.
cd /d "%~dp0.."
node scripts\build-dev-apk.mjs %*
echo.
pause
