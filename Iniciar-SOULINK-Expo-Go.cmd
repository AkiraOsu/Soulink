@echo off
setlocal
cd /d "%~dp0"
set "SOULINK_NODE=node"
where node >nul 2>nul
if errorlevel 1 set "SOULINK_NODE=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"
"%SOULINK_NODE%" --version >nul 2>nul
if errorlevel 1 (
  echo Instala Node.js 22.13 o posterior para ejecutar SOULINK.
  pause
  exit /b 1
)
if not exist "expo\node_modules\expo\bin\cli" (
  echo Faltan dependencias de Expo. Consulta LEEME-Expo-Go.md.
  pause
  exit /b 1
)
"%SOULINK_NODE%" scripts/expo-go.mjs --open
set "SOULINK_EXIT=%ERRORLEVEL%"
pause
exit /b %SOULINK_EXIT%