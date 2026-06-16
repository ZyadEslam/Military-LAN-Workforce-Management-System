@echo off
chcp 65001 >nul
title Military LAN Management System

cd /d "%~dp0"

echo.
echo ========================================
echo   Military LAN Management System
echo ========================================
echo.

if not exist "node_modules" (
    echo Installing dependencies...
    call npm install
    echo.
)

if not exist "server\data\data.json" (
    echo Creating initial files...
)
@REM if exist "server\scripts\initAdmin.js" (
@REM     node server\scripts\initAdmin.js 2>nul
@REM )

echo Starting server...
echo Press Ctrl+C to stop the server
echo.
node server\server.js

pause
