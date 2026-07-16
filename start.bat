@echo off
chcp 65001 >nul
title TaskManager - 任务管理系统

echo ================================================
echo    TaskManager - 任务管理系统启动脚本
echo ================================================
echo.
echo 请选择启动方式:
echo.
echo [1] 开发模式 (前后端同时启动)
echo [2] 仅启动后端服务
echo [3] 仅启动前端服务
echo [4] Docker 容器化部署
echo [5] 退出
echo.

set /p choice=请输入选项 (1-5): 

if "%choice%"=="1" goto dev
if "%choice%"=="2" goto backend
if "%choice%"=="3" goto frontend
if "%choice%"=="4" goto docker
if "%choice%"=="5" goto exit

echo 无效选项，请重新选择
pause
goto start

:dev
echo.
echo ================================================
echo    启动开发模式...
echo ================================================
echo.
echo 正在启动后端服务 (端口 5000)...
start "Backend" cmd /k "cd backend && npm run dev"
timeout /t 3 /nobreak >nul
echo 正在启动前端服务 (端口 5173)...
start "Frontend" cmd /k "cd frontend && npm run dev"
echo.
echo 服务启动完成！
echo 前端访问: http://localhost:5173
echo 后端API: http://localhost:5000
echo.
pause
goto exit

:backend
echo.
echo ================================================
echo    启动后端服务...
echo ================================================
echo.
cd backend
npm run dev
pause
goto exit

:frontend
echo.
echo ================================================
echo    启动前端服务...
echo ================================================
echo.
cd frontend
npm run dev
pause
goto exit

:docker
echo.
echo ================================================
echo    Docker 容器化部署...
echo ================================================
echo.
echo 检查 Docker 是否运行...
docker ps >nul 2>&1
if %errorlevel% neq 0 (
    echo Docker 未运行，请先启动 Docker Desktop
    pause
    goto exit
)
echo Docker 运行正常
echo.
echo 构建并启动容器...
docker-compose up -d --build
echo.
echo 容器启动完成！
echo 前端访问: http://localhost:3000
echo 后端API: http://localhost:5000
echo.
echo 查看容器状态: docker ps
echo 停止容器: docker-compose down
pause
goto exit

:exit
echo.
echo 退出启动脚本...
