@echo off
title LexCite — Uninstall Microsoft Word Add-in
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\uninstall-word-win.ps1"
echo.
pause
