@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo 正在启动《水豚小窝》本地服务，请稍候...
".venv\Scripts\python.exe" app.py
pause
