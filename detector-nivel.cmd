@echo off
title Detector de nivel - PoE2 Squad
python "%~dp0scripts\level_server.py" %*
if errorlevel 1 pause
