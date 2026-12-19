@echo off
cd /d "%~dp0"
if exist "%~dp0Abrir.vbs" (
  start "" wscript.exe "%~dp0Abrir.vbs"
  exit /b 0
)
if exist "runtime\node.exe" (
  "runtime\node.exe" server.mjs %*
) else (
  where node >nul 2>&1
  if errorlevel 1 (
    echo.
    echo No se encontro Node.js.
    echo Para que sea portable, copia node.exe en la carpeta runtime de XT5Control-Windows.
    echo.
    pause
    exit /b 1
  )
  node server.mjs %*
)
