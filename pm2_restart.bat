@echo off
REM After git pull (server changes) or editing settings_local.bat: run this instead of reopening start_server.bat
cd /d "%~dp0"
call pm2 delete process-control >nul 2>nul
call pm2 start ecosystem.config.js
call pm2 save
call pm2 status
timeout /t 5
