@echo off
setlocal
cd /d "%~dp0"
set "SOULINK_NODE=node"
where node >nul 2>nul
if errorlevel 1 set "SOULINK_NODE=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"
"%SOULINK_NODE%" --version >nul 2>nul
if errorlevel 1 goto failed
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts\Preparar-Tunel.ps1
if errorlevel 1 goto failed
"%SOULINK_NODE%" node_modules\vinext\dist\cli.js build
if errorlevel 1 goto failed
"%SOULINK_NODE%" scripts\expo-remote.mjs --open
if errorlevel 1 goto failed
exit /b 0
:failed
echo No se pudo iniciar SOULINK remoto. Revisa los mensajes de arriba.
pause
exit /b 1
