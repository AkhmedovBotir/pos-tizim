@echo off
chcp 65001 >nul
set "LNK=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\POS-Avto-Chek-Agent.lnk"
if exist "%LNK%" (
  del /f /q "%LNK%"
  echo [OK] Startup dan olib tashlandi
) else (
  echo [i] Shortcut topilmadi
)
pause
