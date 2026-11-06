@echo off
title POS Store - Xprinter XP-365B (oynasiz)
echo ================================================================
echo   POS Store - Xprinter XP-365B Avtomatik (Oynasiz) Rejim
echo ================================================================
echo.
echo Chrome "Pechat" oynasini so'ramaydi (--kiosk-printing).
echo Avval store-panel ni ishga tushiring (npm run dev), keyin shu bat.
echo.

REM Store panel Vite porti (package.json / vite config)
set STORE_URL=http://localhost:5174

start "" chrome.exe --kiosk-printing "%STORE_URL%"

exit
