@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo Node.js 24 veya daha yeni bir surum gerekli.
  pause
  exit /b 1
)
if not defined PORT set "PORT=4190"
echo Engelsiz Kopru - pencereyi kapattiginizda yerel sunucu durur.
if not defined PUBLIC_ORIGIN start "" "http://localhost:%PORT%/"
node server/index.mjs
if errorlevel 1 pause
