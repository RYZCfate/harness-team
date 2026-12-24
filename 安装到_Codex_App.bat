@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
set "CODEX_ARG=%~1"

if not exist "%~dp0node_modules" (
    echo 首次运行，正在安装依赖...
    call pnpm install
    if errorlevel 1 (
        echo [错误] 依赖安装失败，请确认已安装 Node.js 24+ 与 pnpm。
        pause
        exit /b 1
    )
)

echo 正在构建 harness-team 核心与 Codex App 原生插件包...
call pnpm run build
if errorlevel 1 (
    echo [错误] TypeScript 编译失败。
    pause
    exit /b 1
)
call pnpm run build:codex-plugin
if errorlevel 1 (
    echo [错误] Codex App 插件打包失败。
    pause
    exit /b 1
)

echo 正在将 AI Team 协作室插件注册并安装到 Codex App（安装前请先退出 Codex App）...
if defined CODEX_ARG (
    node "%~dp0dist\cli\ai-team.js" install-codex --enable-mcp-apps --codex "%CODEX_ARG%"
) else (
    node "%~dp0dist\cli\ai-team.js" install-codex --enable-mcp-apps
)
if errorlevel 1 (
    echo [错误] 安装到 Codex App 失败，请先退出 Codex App 后重试，或传入 codex.exe 路径。
    pause
    exit /b 1
)

echo.
echo [完成] 已成功安装「AI Team 协作室」Codex App 插件！
echo 请重新打开 Codex App，即可在插件列表与对话中使用。
pause
endlocal
