@echo off
chcp 65001 >nul
echo ========================================
echo        试卷排版系统 - By. pmcpm
echo ========================================
echo.

REM 设置工作目录
cd /d "%~dp0"

REM 检查 Python 是否安装
python --version >nul 2>&1
if %errorlevel% neq 0 (
    echo [错误] 未检测到 Python，请先安装 Python
    pause
    exit /b 1
)

REM 检查 Node.js 是否安装
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo [错误] 未检测到 Node.js，请先安装 Node.js
    pause
    exit /b 1
)

echo [✓] 环境检查通过
echo.

REM 1. 启动后端服务（激活 conda 环境）
echo [1/3] 正在启动后端服务...
start "" cmd /k "call E:\anaconda3\Scripts\activate.bat AI_torch && cd /d "%~dp0backend" && python app.py"
timeout /t 5 /nobreak >nul
echo [✓] 后端服务已启动 (http://localhost:5000)
echo.

REM 2. 启动前端服务
echo [2/3] 正在启动前端服务...
cd front_page
start "" cmd /k "npm run dev"
cd ..
timeout /t 8 /nobreak >nul
echo [✓] 前端服务已启动 (http://localhost:5173)
echo.

REM 3. 打开浏览器
echo [3/3] 正在打开前端页面...
timeout /t 2 /nobreak >nul
start http://localhost:5173
echo [✓] 浏览器已打开
echo.

echo ========================================
echo      启动完成！
echo ========================================
echo.
echo 后端服务：http://localhost:5000
echo 前端服务：http://localhost:5173
echo.
echo 按任意键退出此窗口...
pause >nul
