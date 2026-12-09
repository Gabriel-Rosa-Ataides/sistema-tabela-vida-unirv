@echo off
setlocal
title Iniciar Sistema - Tabela de Vida Ecologica
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0iniciar-sistema.ps1"
if errorlevel 1 (
  echo.
  echo Nao foi possivel concluir. Confira a mensagem acima.
  pause
)
endlocal
