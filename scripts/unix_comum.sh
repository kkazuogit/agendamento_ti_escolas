#!/usr/bin/env bash
# Biblioteca compartilhada para instalacao e diagnostico em Linux e macOS.

so_tipo=""
so_nome=""
so_distro=""
so_versao=""
so_familia=""
so_arquitetura=""
so_eh_wsl="false"
gerenciador_pacotes=""

escrever_titulo() {
  printf '\n============================================================\n'
  printf '  %s\n' "$1"
  printf '============================================================\n'
}

escrever_info() {
  printf '[INFO]  %s\n' "$1"
}

escrever_ok() {
  printf '[OK]    %s\n' "$1"
}

escrever_aviso() {
  printf '[AVISO] %s\n' "$1"
}

escrever_erro() {
  printf '[ERRO]  %s\n' "$1" >&2
}

comando_existe() {
  command -v "$1" >/dev/null 2>&1
}

executar_com_sudo() {
  if [ "${EUID:-$(id -u)}" -eq 0 ]; then
    "$@"
  elif comando_existe sudo; then
    sudo "$@"
  else
    escrever_erro "Permissao de root necessaria e comando 'sudo' nao encontrado para executar: $*"
    return 1
  fi
}

nome_amigavel_macos() {
  local versao="$1"
  local major="${versao%%.*}"
  case "$major" in
    26) echo "Tahoe" ;;
    15) echo "Sequoia" ;;
    14) echo "Sonoma" ;;
    13) echo "Ventura" ;;
    12) echo "Monterey" ;;
    11) echo "Big Sur" ;;
    10) echo "Catalina/Anterior" ;;
    *) echo "macOS" ;;
  esac
}

carregar_brew_no_path() {
  if [ -x /opt/homebrew/bin/brew ]; then
    eval "$(/opt/homebrew/bin/brew shellenv)"
  elif [ -x /usr/local/bin/brew ]; then
    eval "$(/usr/local/bin/brew shellenv)"
  fi
}

detectar_sistema_operacional() {
  local uname_s
  local uname_m
  uname_s="$(uname -s)"
  uname_m="$(uname -m)"

  case "$uname_m" in
    x86_64|amd64) so_arquitetura="x86_64" ;;
    arm64|aarch64) so_arquitetura="arm64" ;;
    *) so_arquitetura="$uname_m" ;;
  esac

  if [ "$uname_s" = "Darwin" ]; then
    so_tipo="macos"
    so_distro="macos"
    so_familia="macos"
    so_versao="$(sw_vers -productVersion 2>/dev/null || echo 'desconhecida')"
    local nome_cod
    nome_cod="$(nome_amigavel_macos "$so_versao")"
    so_nome="macOS $so_versao ($nome_cod)"
    carregar_brew_no_path
    if comando_existe brew; then
      gerenciador_pacotes="brew"
    else
      gerenciador_pacotes="nenhum"
    fi
    return 0
  fi

  if [ "$uname_s" = "Linux" ]; then
    so_tipo="linux"
    if [ -r /proc/version ] && grep -qiE 'microsoft|wsl' /proc/version; then
      so_eh_wsl="true"
    fi

    if [ -r /etc/os-release ]; then
      # shellcheck disable=SC1091
      . /etc/os-release
      so_distro="${ID:-linux}"
      so_versao="${VERSION_ID:-desconhecida}"
      so_nome="${PRETTY_NAME:-$so_distro $so_versao}"
      local id_like_lower
      id_like_lower="$(printf '%s %s' "${ID:-}" "${ID_LIKE:-}" | tr '[:upper:]' '[:lower:]')"
      case "$id_like_lower" in
        *debian*|*ubuntu*|*mint*|*pop*|*zorin*|*elementary*)
          so_familia="debian"
          ;;
        *fedora*|*rhel*|*centos*|*rocky*|*alma*)
          so_familia="rhel"
          ;;
        *arch*|*manjaro*|*endeavouros*)
          so_familia="arch"
          ;;
        *suse*|*opensuse*)
          so_familia="suse"
          ;;
        *alpine*)
          so_familia="alpine"
          ;;
        *)
          so_familia="desconhecida"
          ;;
      esac
    else
      so_distro="linux"
      so_versao="desconhecida"
      so_nome="Linux generico"
      so_familia="desconhecida"
    fi

    if comando_existe apt-get; then
      gerenciador_pacotes="apt"
    elif comando_existe dnf; then
      gerenciador_pacotes="dnf"
    elif comando_existe yum; then
      gerenciador_pacotes="yum"
    elif comando_existe pacman; then
      gerenciador_pacotes="pacman"
    elif comando_existe zypper; then
      gerenciador_pacotes="zypper"
    elif comando_existe apk; then
      gerenciador_pacotes="apk"
    else
      gerenciador_pacotes="nenhum"
    fi
    return 0
  fi

  escrever_erro "Sistema operacional nao suportado: $uname_s"
  return 1
}

resolver_caminho_repositorio() {
  local raiz_script="$1"
  if [ -f "$raiz_script/package.json" ] && [ -f "$raiz_script/supabase/config.toml" ]; then
    echo "$raiz_script"
    return 0
  fi

  local pasta_padrao="$HOME/agendamento_ti_escolas"
  if [ -f "$pasta_padrao/package.json" ] && [ -f "$pasta_padrao/supabase/config.toml" ]; then
    echo "$pasta_padrao"
    return 0
  fi

  return 1
}
