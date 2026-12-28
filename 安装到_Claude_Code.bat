@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
set "CLAUDE_ARG=%~1"
set "PM=npm"
where pnpm >nul 2>nul && set "PM=pnpm"
if not exist "%~dp0node_modules" (
    echo 首次运行，正在使用 %PM% 安装依赖...
    call %PM% install
    if errorlevel 1 ( echo [错误] 依赖安装失败，请确认已安装 Node.js 22.13+ LTS / 24+。 & pause & exit /b 1 )
)
call %PM% run build
if errorlevel 1 ( echo [错误] TypeScript 编译失败。 & pause & exit /b 1 )
call %PM% run build:claude-plugin
if errorlevel 1 ( echo [错误] Claude Code 插件打包失败。 & pause & exit /b 1 )
if defined CLAUDE_ARG (
    node "%~dp0dist\cli\ai-team.js" install-claude --claude "%CLAUDE_ARG%"
) else (
    node "%~dp0dist\cli\ai-team.js" install-claude
)
if errorlevel 1 ( echo [错误] 安装到 Claude Code 失败，请确认已安装 claude CLI。 & pause & exit /b 1 )
echo.
echo [完成] 已成功安装 Harness Team Claude Code 插件！重新进入 Claude Code 并输入 /harness-team 即可使用。
pause
endlocal
