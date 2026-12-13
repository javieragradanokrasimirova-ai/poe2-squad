@echo off
cd /d "%~dp0"
python scripts\panel_windows.py apagar
if errorlevel 1 pause
