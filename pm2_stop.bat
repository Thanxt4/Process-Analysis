@echo off
REM Stop the PM2 server (to go back to start_server.bat window mode)
cd /d "%~dp0"
call pm2 delete process-control
call pm2 save --force
pause
