@echo off
cd /d "%~dp0"
title SupportDesk SA
py app.py
if errorlevel 1 python app.py
pause
