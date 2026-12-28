@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
set "PM=npm"
where pnpm >nul 2>nul && set "PM=pnpm"
if not exist "%~dp0node_modules" (
    echo 首次运行，正在使用 %PM% 安装依赖...
    call %PM% install
    if errorlevel 1 ( echo [错误] 依赖安装失败，请确认已安装 Node.js 22.13+ LTS / 24+。 & pause & exit /b 1 )
)
if not exist "%~dp0dist\cli\ai-team.js" (
    call %PM% run build
    if errorlevel 1 ( echo [错误] 编译失败。 & pause & exit /b 1 )
)
echo 正在启动 Harness Team 可视化配置与协作工作台 (http://127.0.0.1:47892/?tab=settings)...
start "" "http://127.0.0.1:47892/?tab=settings"
node "%~dp0dist\cli\ai-team.js" console --port 47892
endlocal
