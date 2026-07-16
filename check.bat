@echo off
title TaskManager - Check

echo ================================================
echo    TaskManager - Environment Check
echo ================================================
echo.

set "all_ok=1"

echo [1] Checking Node.js...
node --version >nul 2>&1
if %errorlevel% equ 0 (
    echo     OK: Node.js installed
) else (
    echo     ERROR: Node.js not installed
    set "all_ok=0"
)

echo.
echo [2] Checking npm...
npm --version >nul 2>&1
if %errorlevel% equ 0 (
    echo     OK: npm installed
) else (
    echo     ERROR: npm not installed
    set "all_ok=0"
)

echo.
echo [3] Checking backend dependencies...
if exist "backend\node_modules" (
    echo     OK: Backend dependencies installed
) else (
    echo     ERROR: Backend dependencies not installed
    set "all_ok=0"
)

echo.
echo [4] Checking frontend dependencies...
if exist "frontend\node_modules" (
    echo     OK: Frontend dependencies installed
) else (
    echo     ERROR: Frontend dependencies not installed
    set "all_ok=0"
)

echo.
echo [5] Checking Prisma client...
if exist "backend\node_modules\.prisma\client" (
    echo     OK: Prisma client generated
) else (
    echo     ERROR: Prisma client not generated
    set "all_ok=0"
)

echo.
echo [6] Checking database...
if exist "backend\devinsight.db" (
    echo     OK: Database exists
) else (
    echo     WARN: Database not found, will be created
)

echo.
echo ================================================
if "%all_ok%"=="1" (
    echo    Environment OK!
    echo.
    echo    Run start.bat to launch
) else (
    echo    Environment check FAILED
)
echo ================================================
echo.
pause
