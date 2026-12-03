@echo off
title Fortnite Treasure Squad Server
cd /d "%~dp0"
py -m pip install -r requirements.txt
py server.py
pause
