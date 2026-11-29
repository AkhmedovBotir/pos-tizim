@echo off
chcp 65001 >nul
cd /d "%~dp0"
title POS Avto-Chek Agent
color 0A

echo.
echo  ========================================
echo   POS AVTO-CHEK AGENT  (oynasiz chop)
echo   http://127.0.0.1:17325
echo  ========================================
echo.

set "PY="
set "PYMODE=exe"
set "VENV_PY=%~dp0..\..\backend\.venv\Scripts\python.exe"

if exist "%VENV_PY%" (
  set "PY=%VENV_PY%"
  goto :py_ready
)
if exist "%LOCALAPPDATA%\Programs\Python\Python312\python.exe" (
  set "PY=%LOCALAPPDATA%\Programs\Python\Python312\python.exe"
  goto :py_ready
)
if exist "%LOCALAPPDATA%\Programs\Python\Python311\python.exe" (
  set "PY=%LOCALAPPDATA%\Programs\Python\Python311\python.exe"
  goto :py_ready
)

where py >nul 2>&1
if not errorlevel 1 (
  set "PY=py"
  set "PYMODE=launcher"
  goto :py_ready
)
where python >nul 2>&1
if not errorlevel 1 (
  set "PY=python"
  set "PYMODE=cmd"
  goto :py_ready
)

echo [XATO] Python topilmadi.
pause
exit /b 1

:py_ready
echo [OK] Python: %PY%

if "%PYMODE%"=="launcher" (
  py -3 -c "import fastapi,uvicorn,PIL" >nul 2>&1
) else if "%PYMODE%"=="cmd" (
  python -c "import fastapi,uvicorn,PIL" >nul 2>&1
) else (
  "%PY%" -c "import fastapi,uvicorn,PIL" >nul 2>&1
)
if errorlevel 1 (
  echo [..] Kutubxonalar o'rnatilmoqda...
  if "%PYMODE%"=="launcher" (
    py -3 -m pip install -q -r "%~dp0requirements.txt"
  ) else if "%PYMODE%"=="cmd" (
    python -m pip install -q -r "%~dp0requirements.txt"
  ) else (
    "%PY%" -m pip install -q -r "%~dp0requirements.txt"
  )
)

for /f "tokens=5" %%a in ('netstat -ano 2^>nul ^| findstr ":17325" ^| findstr "LISTENING"') do (
  taskkill /F /PID %%a >nul 2>&1
)

echo [OK] Agent fon rejimida (oynasiz)...
start "" wscript.exe "%~dp0start_hidden.vbs"
echo [OK] 127.0.0.1:17325 — bu oynani yopishingiz mumkin
timeout /t 2 /nobreak >nul
exit /b 0
