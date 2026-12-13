@echo off
cd /d "%~dp0"
python scripts\panel_windows.py activar --abrir
if errorlevel 1 pause
