@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Avto-chek — Windows Startup

set "STARTUP=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup"
set "LNK=%STARTUP%\POS-Avto-Chek-Agent.lnk"
set "TARGET=%~dp0start.bat"

echo.
echo  Avto-chek agentini Windows ochilganda avtomatik ishga tushirish
echo  Shortcut: %LNK%
echo.

powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$ws = New-Object -ComObject WScript.Shell; $s = $ws.CreateShortcut('%LNK%'); $s.TargetPath = '%TARGET%'; $s.WorkingDirectory = '%~dp0'; $s.WindowStyle = 7; $s.Description = 'POS Avto-Chek Print Agent'; $s.Save(); Write-Host '[OK] Startup ga qo`shildi'"

if errorlevel 1 (
  echo [XATO] Shortcut yaratilmadi
  pause
  exit /b 1
)

echo.
echo  Endi start.bat ni ishga tushiramiz...
echo.
start "" "%~dp0start.bat"
echo [OK] Tayyor. Kompyuter qayta ochilganda ham agent ishga tushadi.
pause
