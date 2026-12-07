@echo off
REM ===== Run the server with PM2 (first time only) =====
REM Needs Node.js first: https://nodejs.org (LTS)
cd /d "%~dp0"
where node >nul 2>nul || (echo [ERROR] Node.js not found - install it from https://nodejs.org first & pause & exit /b 1)
if not exist ".venv\Scripts\python.exe" (echo [ERROR] .venv not found - run start_server.bat once first & pause & exit /b 1)
where pm2 >nul 2>nul || call npm install -g pm2 pm2-windows-startup
if not exist "data\logs" mkdir "data\logs"
REM Stop the old window server (if running) so port 8000 is free
for /f "tokens=5" %%p in ('netstat -ano ^| findstr /R /C:":8000 .*LISTENING"') do taskkill /PID %%p /F >nul 2>nul
call pm2 delete process-control >nul 2>nul
call pm2 start ecosystem.config.js
call pm2 save
call pm2-startup install
echo.
echo  DONE: server runs in the background (no window) and starts automatically with Windows.
echo  Status: pm2 status    Logs: pm2 logs process-control
pause
