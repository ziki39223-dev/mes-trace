@echo off
chcp 65001 >nul
title TaskManager - 安装脚本

echo ================================================
echo    TaskManager - 任务管理系统安装脚本
echo ================================================
echo.

echo 检查 Node.js 环境...
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Node.js 未安装，请先安装 Node.js 20.x 或更高版本
    echo 下载地址: https://nodejs.org/
    pause
    exit /b 1
)

echo 检查 npm 环境...
npm --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: npm 未安装
    pause
    exit /b 1
)

echo.
echo 安装后端依赖...
cd backend
call npm install

echo.
echo 安装前端依赖...
cd ../frontend
call npm install

echo.
echo 生成 Prisma 客户端...
cd ../backend
npx prisma generate

echo.
echo 运行数据库迁移...
npx prisma migrate dev --name init

echo.
echo ================================================
echo    安装完成！
echo ================================================
echo.
echo 下一步：
echo 1. 运行 start.bat 启动应用
echo 2. 使用默认测试账户登录
echo    邮箱: test@example.com
echo    密码: password123
echo.
echo 或运行 seed.ts 添加测试数据：
echo    cd backend && npx tsx src/seed.ts
echo.
pause
