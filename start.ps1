<#
.SYNOPSIS
TaskManager 任务管理系统启动程序

.DESCRIPTION
提供一个友好的界面来启动 TaskManager 任务管理系统的各种运行模式
#>

$ErrorActionPreference = "SilentlyContinue"

function Show-Menu {
    Clear-Host
    Write-Host "================================================" -ForegroundColor Cyan
    Write-Host "    TaskManager - 任务管理系统" -ForegroundColor Cyan
    Write-Host "================================================" -ForegroundColor Cyan
    Write-Host ""
    Write-Host "[1] 开发模式 (前后端同时启动)" -ForegroundColor White
    Write-Host "[2] 仅启动后端服务" -ForegroundColor White
    Write-Host "[3] 仅启动前端服务" -ForegroundColor White
    Write-Host "[4] Docker 容器化部署" -ForegroundColor White
    Write-Host "[5] 安装依赖" -ForegroundColor Yellow
    Write-Host "[6] 运行测试" -ForegroundColor Yellow
    Write-Host "[7] 退出" -ForegroundColor Red
    Write-Host ""
    $choice = Read-Host "请输入选项 (1-7)"
    return $choice
}

function Start-DevMode {
    Write-Host ""
    Write-Host "================================================" -ForegroundColor Cyan
    Write-Host "    启动开发模式..." -ForegroundColor Cyan
    Write-Host "================================================" -ForegroundColor Cyan
    Write-Host ""
    
    Write-Host "正在启动后端服务 (端口 5000)... " -ForegroundColor Yellow
    Start-Process -FilePath "cmd.exe" -ArgumentList "/k", "cd backend && npm run dev" -WindowStyle Normal
    
    Write-Host "等待后端启动..." -ForegroundColor Gray
    Start-Sleep -Seconds 3
    
    Write-Host "正在启动前端服务 (端口 5173)... " -ForegroundColor Yellow
    Start-Process -FilePath "cmd.exe" -ArgumentList "/k", "cd frontend && npm run dev" -WindowStyle Normal
    
    Write-Host ""
    Write-Host "服务启动完成！" -ForegroundColor Green
    Write-Host "前端访问: http://localhost:5173" -ForegroundColor White
    Write-Host "后端API: http://localhost:5000" -ForegroundColor White
    Write-Host ""
    Write-Host "按任意键返回主菜单..." -ForegroundColor Gray
    $null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")
}

function Start-Backend {
    Write-Host ""
    Write-Host "================================================" -ForegroundColor Cyan
    Write-Host "    启动后端服务..." -ForegroundColor Cyan
    Write-Host "================================================" -ForegroundColor Cyan
    Write-Host ""
    
    Set-Location "backend"
    npm run dev
}

function Start-Frontend {
    Write-Host ""
    Write-Host "================================================" -ForegroundColor Cyan
    Write-Host "    启动前端服务..." -ForegroundColor Cyan
    Write-Host "================================================" -ForegroundColor Cyan
    Write-Host ""
    
    Set-Location "frontend"
    npm run dev
}

function Start-Docker {
    Write-Host ""
    Write-Host "================================================" -ForegroundColor Cyan
    Write-Host "    Docker 容器化部署..." -ForegroundColor Cyan
    Write-Host "================================================" -ForegroundColor Cyan
    Write-Host ""
    
    Write-Host "检查 Docker 是否运行... " -ForegroundColor Yellow
    docker ps | Out-Null
    
    if ($LASTEXITCODE -ne 0) {
        Write-Host "Docker 未运行，请先启动 Docker Desktop" -ForegroundColor Red
        Write-Host ""
        Write-Host "按任意键返回主菜单..." -ForegroundColor Gray
        $null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")
        return
    }
    
    Write-Host "Docker 运行正常" -ForegroundColor Green
    Write-Host ""
    Write-Host "构建并启动容器... " -ForegroundColor Yellow
    
    if (-not (Test-Path ".env")) {
        Write-Host "创建 .env 文件..." -ForegroundColor Gray
        @"
JWT_SECRET=$(New-Guid).ToString()
"@ | Out-File ".env" -Encoding utf8
    }
    
    docker-compose up -d --build
    
    Write-Host ""
    Write-Host "容器启动完成！" -ForegroundColor Green
    Write-Host "前端访问: http://localhost:3000" -ForegroundColor White
    Write-Host "后端API: http://localhost:5000" -ForegroundColor White
    Write-Host ""
    Write-Host "查看容器状态: docker ps" -ForegroundColor Gray
    Write-Host "停止容器: docker-compose down" -ForegroundColor Gray
    Write-Host ""
    Write-Host "按任意键返回主菜单..." -ForegroundColor Gray
    $null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")
}

function Install-Dependencies {
    Write-Host ""
    Write-Host "================================================" -ForegroundColor Cyan
    Write-Host "    安装依赖..." -ForegroundColor Cyan
    Write-Host "================================================" -ForegroundColor Cyan
    Write-Host ""
    
    Write-Host "安装后端依赖... " -ForegroundColor Yellow
    Set-Location "backend"
    npm install
    
    Write-Host ""
    Write-Host "安装前端依赖... " -ForegroundColor Yellow
    Set-Location "../frontend"
    npm install
    
    Write-Host ""
    Write-Host "生成 Prisma 客户端... " -ForegroundColor Yellow
    Set-Location "../backend"
    npx prisma generate
    
    Write-Host ""
    Write-Host "依赖安装完成！" -ForegroundColor Green
    Write-Host ""
    Write-Host "按任意键返回主菜单..." -ForegroundColor Gray
    $null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")
}

function Run-Tests {
    Write-Host ""
    Write-Host "================================================" -ForegroundColor Cyan
    Write-Host "    运行测试..." -ForegroundColor Cyan
    Write-Host "================================================" -ForegroundColor Cyan
    Write-Host ""
    
    Write-Host "运行后端测试... " -ForegroundColor Yellow
    Set-Location "backend"
    npm run test
    
    Write-Host ""
    Write-Host "按任意键返回主菜单..." -ForegroundColor Gray
    $null = $Host.UI.RawUI.ReadKey("NoEcho,IncludeKeyDown")
}

function Main {
    Set-Location $PSScriptRoot
    
    do {
        $choice = Show-Menu
        
        switch ($choice) {
            "1" { Start-DevMode }
            "2" { Start-Backend }
            "3" { Start-Frontend }
            "4" { Start-Docker }
            "5" { Install-Dependencies }
            "6" { Run-Tests }
            "7" { 
                Write-Host ""
                Write-Host "退出启动程序..." -ForegroundColor Gray
                break 
            }
            default { 
                Write-Host ""
                Write-Host "无效选项，请重新选择" -ForegroundColor Red
                Start-Sleep -Seconds 2
            }
        }
    } while ($choice -ne "7")
}

Main
