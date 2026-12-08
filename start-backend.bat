@echo off
echo Starting SeaHome Net Backend...
echo.

REM Kill any existing Node.js processes
echo Cleaning up existing processes...
taskkill /IM node.exe /F >nul 2>&1

REM Wait a moment for processes to terminate
timeout /t 2 /nobreak >nul

REM Check if port 5000 is free
echo Checking port 5000...
netstat -ano | findstr :5000
if %errorlevel% == 0 (
    echo Port 5000 is still in use. Killing processes...
    for /f "tokens=5" %%a in ('netstat -ano ^| findstr :5000') do (
        taskkill /PID %%a /F >nul 2>&1
    )
    timeout /t 2 /nobreak >nul
)

REM Start the backend
echo Starting backend server...
npm run dev

pause