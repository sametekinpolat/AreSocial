@echo off
rem Raises the AreSocial version (#249): bump-version.bat patch, minor or major.
rem Without an argument it asks which one.
cd /d "%~dp0.."
set PART=%1
if "%PART%"=="" set /p PART="Which part (patch, minor, major)? "
node scripts\bump-version.mjs %PART%
echo.
pause
