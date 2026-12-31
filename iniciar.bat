@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Instale o Node.js para iniciar o servidor estatico local.
  pause
  exit /b 1
)
node serve.mjs --open
pause
