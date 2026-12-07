#!/usr/bin/env bash
set -euo pipefail

diretorio_raiz="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
sistema_uname="$(uname -s)"

case "$sistema_uname" in
  MINGW*|MSYS*|CYGWIN*)
    echo "[INFO] Ambiente Windows detectado ($sistema_uname). Delegando para scripts/instalar_windows.ps1..."
    if command -v powershell.exe >/dev/null 2>&1; then
      exec powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "$diretorio_raiz/scripts/instalar_windows.ps1"
    else
      echo "[ERRO] powershell.exe nao encontrado. Execute instalar_windows.cmd diretamente." >&2
      exit 1
    fi
    ;;
  Linux|Darwin)
    exec bash "$diretorio_raiz/scripts/instalar_unix.sh" "$@"
    ;;
  *)
    echo "[ERRO] Sistema operacional nao suportado: $sistema_uname" >&2
    exit 1
    ;;
esac
