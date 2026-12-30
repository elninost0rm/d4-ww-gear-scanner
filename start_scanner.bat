@echo off
setlocal
cd /d "%~dp0"
where pythonw >nul 2>nul
if %errorlevel%==0 (
  start "" pythonw "%~dp0app.py"
  exit /b 0
)
where python >nul 2>nul
if %errorlevel%==0 (
  start "" python "%~dp0app.py"
  exit /b 0
)
echo Python was not found on PATH. Install Python 3.12 and run:
echo   pip install -r requirements.txt
echo   npm install
pause
