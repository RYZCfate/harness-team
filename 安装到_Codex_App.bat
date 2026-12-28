@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
set "CODEX_ARG=%~1"
set "PM=npm"
where pnpm >nul 2>nul && set "PM=pnpm"
if not exist "%~dp0node_modules" (
    echo 首次运行，正在使用 %PM% 安装依赖...
    call %PM% install
    if errorlevel 1 ( echo [错误] 依赖安装失败，请确认已安装 Node.js 22.13+ LTS / 24+。 & pause & exit /b 1 )
)
call %PM% run build
if errorlevel 1 ( echo [错误] TypeScript 编译失败。 & pause & exit /b 1 )
call %PM% run build:codex-plugin
if errorlevel 1 ( echo [错误] Codex App 插件打包失败。 & pause & exit /b 1 )
if defined CODEX_ARG (
    node "%~dp0dist\cli\ai-team.js" install-codex --enable-mcp-apps --codex "%CODEX_ARG%"
) else (
    node "%~dp0dist\cli\ai-team.js" install-codex --enable-mcp-apps
)
if errorlevel 1 ( echo [错误] 安装到 Codex App 失败，请先退出 Codex App 后重试。 & pause & exit /b 1 )
echo.
echo [完成] 已成功安装 Harness Team Codex App 插件！请重新打开 Codex App。
pause
endlocal
