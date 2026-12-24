@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"

if not exist "%~dp0dist\cli\ai-team.js" (
    call pnpm run build
    if errorlevel 1 (
        echo [错误] 编译失败，请确认已安装 Node.js 24+ 与 pnpm。
        pause
        exit /b 1
    )
)

echo 正在启动 AI Team 团队与模块可视化配置面板 (http://127.0.0.1:47892/?tab=settings)...
start "" "http://127.0.0.1:47892/?tab=settings"
node "%~dp0dist\cli\ai-team.js" console --port 47892
endlocal
