@echo off
title LexCite — Install Microsoft Word Add-in
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\install-word-win.ps1"
echo.
pause
