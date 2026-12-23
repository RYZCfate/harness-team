@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
set "PLUGIN_DIR=%~dp0dist\dsh-plugin"
set "DSH_CMD=%~1"

if not exist "%~dp0node_modules" (
    echo 首次运行，正在安装依赖...
    call pnpm install
    if errorlevel 1 (
        echo [错误] 依赖安装失败，请确认已安装 Node.js 24+ 与 pnpm。
        pause
        exit /b 1
    )
)

echo 正在打包 harness-team (DeepSeek Harness 单进程插件)...
call pnpm run build:dsh-plugin
if errorlevel 1 (
    echo [错误] 插件打包失败，请确认已安装 Node.js 24+ 与 pnpm。
    pause
    exit /b 1
)

if not defined DSH_CMD if defined DSH_BIN set "DSH_CMD=%DSH_BIN%"
if not defined DSH_CMD (
    for /f "delims=" %%i in ('where dsh.cmd 2^>nul') do if not defined DSH_CMD set "DSH_CMD=%%i"
)
if not defined DSH_CMD if exist "%LOCALAPPDATA%\Programs\DeepSeek Harness\resources\runtime\cli\bin\dsh.cmd" set "DSH_CMD=%LOCALAPPDATA%\Programs\DeepSeek Harness\resources\runtime\cli\bin\dsh.cmd"
if not defined DSH_CMD if exist "%ProgramFiles%\DeepSeek Harness\resources\runtime\cli\bin\dsh.cmd" set "DSH_CMD=%ProgramFiles%\DeepSeek Harness\resources\runtime\cli\bin\dsh.cmd"

if not defined DSH_CMD (
    echo [错误] 未自动找到 DeepSeek Harness 的 dsh.cmd。
    echo 请将其加入 PATH、设置环境变量 DSH_BIN，或直接传入路径：
    echo   安装到_DeepSeek_Harness.bat "你的安装目录\resources\runtime\cli\bin\dsh.cmd"
    pause
    exit /b 1
)

echo 正在将 harness-team 单进程插件注册到 DeepSeek Harness Desktop...
call "%DSH_CMD%" plugin --profile desktop add "%PLUGIN_DIR%"
if errorlevel 1 (
    echo [错误] 插件安装失败，请查看上方输出。
    pause
    exit /b 1
)

echo.
echo [完成] 已成功安装 harness-team 插件！请完全退出并重新打开 DeepSeek Harness 桌面端使其生效。
pause
endlocal
