@echo off
setlocal EnableExtensions
chcp 65001 >nul

net session >nul 2>&1
if %errorlevel% neq 0 (
  echo Solicitando permissao de Administrador ^(UAC^)...
  powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
  if %errorlevel% neq 0 (
    echo.
    echo [ERRO] Nao foi possivel elevar para Administrador.
    pause
    exit /b 1
  )
  exit /b 0
)

cd /d "%~dp0"

set "SCRIPT_PS1=%~dp0scripts\instalar_windows.ps1"
if not exist "%SCRIPT_PS1%" (
  echo [ERRO] Script PowerShell nao encontrado em: "%SCRIPT_PS1%"
  echo Baixe o repositorio completo ou verifique a pasta scripts\.
  pause
  exit /b 1
)

powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%SCRIPT_PS1%"
set "CODIGO_SAIDA=%errorlevel%"

if %CODIGO_SAIDA% neq 0 (
  echo.
  echo [AVISO] A instalacao foi encerrada com codigo %CODIGO_SAIDA%.
  pause
)

exit /b %CODIGO_SAIDA%
