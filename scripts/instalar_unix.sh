#!/usr/bin/env bash
set -euo pipefail

diretorio_scripts="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
diretorio_raiz_padrao="$(dirname "$diretorio_scripts")"
url_repositorio="https://github.com/kkazuogit/agendamento_ti_escolas.git"

# shellcheck source=unix_comum.sh
. "$diretorio_scripts/unix_comum.sh"

somente_diagnostico="false"
sem_iniciar="false"
etapa_inicial=1

mostrar_ajuda() {
  cat <<'EOF'
Uso: ./instalar.sh [opcoes]

Opcoes:
  --diagnostico     Apenas identifica o sistema operacional e verifica dependencias.
  --sem-iniciar     Nao inicia o servidor Vite ao final da configuracao.
  --etapa N         Inicia a partir da etapa N (1 a 5).
  --ajuda, -h       Exibe esta ajuda.
EOF
}

while [ "$#" -gt 0 ]; do
  case "$1" in
    --diagnostico)
      somente_diagnostico="true"
      ;;
    --sem-iniciar)
      sem_iniciar="true"
      ;;
    --etapa)
      shift
      etapa_inicial="${1:-1}"
      ;;
    --ajuda|-h)
      mostrar_ajuda
      exit 0
      ;;
    *)
      escrever_erro "Opcao desconhecida: $1"
      mostrar_ajuda
      exit 1
      ;;
  esac
  shift
done

iniciar_log() {
  local pasta_logs="$diretorio_raiz_padrao/logs"
  mkdir -p "$pasta_logs"
  local carimbo
  carimbo="$(date '+%Y%m%d_%H%M%S')"
  local arquivo_log="$pasta_logs/instalacao_unix_${carimbo}.log"
  exec > >(tee -a "$arquivo_log") 2>&1
  escrever_info "Log desta execucao: $arquivo_log"
}

versao_major_node() {
  if ! comando_existe node; then
    echo "0"
    return
  fi
  local ver
  ver="$(node -v 2>/dev/null || echo 'v0')"
  ver="${ver#v}"
  echo "${ver%%.*}"
}

etapa_01_diagnostico() {
  escrever_titulo "01. Diagnostico do Ambiente ($so_tipo)"
  escrever_info "Sistema: $so_nome | Distro: $so_distro | Familia: $so_familia | Versao: $so_versao | Arquitetura: $so_arquitetura"
  if [ "$so_eh_wsl" = "true" ]; then
    escrever_info "Ambiente WSL detectado dentro do Windows."
  fi
  escrever_info "Gerenciador de pacotes: $gerenciador_pacotes"

  if comando_existe git; then
    escrever_ok "Git: $(git --version)"
  else
    escrever_aviso "Git nao instalado."
  fi

  local major_node
  major_node="$(versao_major_node)"
  if [ "$major_node" -eq 22 ]; then
    escrever_ok "Node.js: $(node -v) (compativel com >=22 <23)."
  elif [ "$major_node" -gt 22 ]; then
    escrever_aviso "Node.js: $(node -v) (projeto recomenda v22 LTS)."
  elif [ "$major_node" -gt 0 ]; then
    escrever_aviso "Node.js: $(node -v) (inferior a v22; sera atualizado)."
  else
    escrever_aviso "Node.js nao instalado."
  fi

  if comando_existe docker; then
    if docker info >/dev/null 2>&1; then
      escrever_ok "Docker CLI e daemon respondendo."
    else
      escrever_aviso "Docker instalado, mas daemon nao esta respondendo."
    fi
  else
    escrever_aviso "Docker nao instalado."
  fi

  local repo=""
  if repo="$(resolver_caminho_repositorio "$diretorio_raiz_padrao")"; then
    escrever_ok "Repositorio encontrado em: $repo"
    [ -f "$repo/.env" ] && escrever_ok "Arquivo .env presente." || escrever_aviso "Arquivo .env sera criado na etapa 04."
    [ -d "$repo/node_modules" ] && escrever_ok "Pasta node_modules presente." || escrever_aviso "Pasta node_modules sera instalada na etapa 04."
  else
    escrever_aviso "Repositorio nao encontrado localmente (sera clonado na etapa 04)."
  fi
}

garantir_homebrew_macos() {
  carregar_brew_no_path
  if ! xcode-select -p >/dev/null 2>&1; then
    escrever_info "Instalando Xcode Command Line Tools..."
    xcode-select --install || true
    escrever_aviso "Se uma janela de instalacao do Xcode CLT abriu, conclua-a antes de continuar."
  fi

  if ! comando_existe brew; then
    escrever_info "Homebrew nao encontrado. Instalando Homebrew..."
    /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
    carregar_brew_no_path
  fi

  if ! comando_existe brew; then
    escrever_erro "Nao foi possivel inicializar o Homebrew."
    return 1
  fi
  gerenciador_pacotes="brew"
  escrever_ok "Homebrew pronto."
}

instalar_base_linux() {
  case "$gerenciador_pacotes" in
    apt)
      executar_com_sudo apt-get update -y
      executar_com_sudo apt-get install -y curl ca-certificates gnupg
      ;;
    dnf)
      executar_com_sudo dnf install -y curl ca-certificates gnupg2
      ;;
    yum)
      executar_com_sudo yum install -y curl ca-certificates gnupg2
      ;;
    pacman)
      executar_com_sudo pacman -Sy --noconfirm curl ca-certificates
      ;;
    zypper)
      executar_com_sudo zypper --non-interactive install curl ca-certificates
      ;;
    apk)
      executar_com_sudo apk add --no-cache curl ca-certificates bash
      ;;
    *)
      escrever_erro "Nenhum gerenciador de pacotes suportado encontrado (apt, dnf, yum, pacman, zypper, apk)."
      return 1
      ;;
  esac
}

instalar_git() {
  if comando_existe git; then
    escrever_ok "Git ja instalado: $(git --version)"
    return 0
  fi

  escrever_info "Instalando Git..."
  case "$gerenciador_pacotes" in
    brew) brew install git ;;
    apt) executar_com_sudo apt-get install -y git ;;
    dnf) executar_com_sudo dnf install -y git ;;
    yum) executar_com_sudo yum install -y git ;;
    pacman) executar_com_sudo pacman -S --noconfirm git ;;
    zypper) executar_com_sudo zypper --non-interactive install git ;;
    apk) executar_com_sudo apk add --no-cache git ;;
    *) escrever_erro "Nao foi possivel instalar Git automaticamente."; return 1 ;;
  esac
  escrever_ok "Git instalado: $(git --version)"
}

instalar_node22_tarball_linux() {
  local arq_node="x64"
  if [ "$so_arquitetura" = "arm64" ]; then
    arq_node="arm64"
  fi
  escrever_info "Instalando Node.js 22 LTS via binario oficial (nodejs.org)..."
  local indice_url="https://nodejs.org/dist/latest-v22.x/"
  local arquivo_tar
  arquivo_tar="$(curl -fsSL "$indice_url" | grep -oE "node-v22\.[0-9]+\.[0-9]+-linux-${arq_node}\.tar\.xz" | head -n 1)"
  if [ -z "$arquivo_tar" ]; then
    escrever_erro "Nao foi possivel localizar pacote Node.js 22 para $arq_node."
    return 1
  fi
  local tmp_tar="/tmp/$arquivo_tar"
  curl -fsSL "${indice_url}${arquivo_tar}" -o "$tmp_tar"
  executar_com_sudo rm -rf /usr/local/lib/nodejs
  executar_com_sudo mkdir -p /usr/local/lib/nodejs
  executar_com_sudo tar -xJf "$tmp_tar" -C /usr/local/lib/nodejs
  rm -f "$tmp_tar"
  local pasta_extraida
  pasta_extraida="$(find /usr/local/lib/nodejs -maxdepth 1 -type d -name 'node-v22*' | head -n 1)"
  executar_com_sudo ln -sf "$pasta_extraida/bin/node" /usr/local/bin/node
  executar_com_sudo ln -sf "$pasta_extraida/bin/npm" /usr/local/bin/npm
  executar_com_sudo ln -sf "$pasta_extraida/bin/npx" /usr/local/bin/npx
}

instalar_node22() {
  local major
  major="$(versao_major_node)"
  if [ "$major" -eq 22 ]; then
    escrever_ok "Node.js $(node -v) ja instalado."
    return 0
  elif [ "$major" -gt 22 ]; then
    escrever_aviso "Node.js $(node -v) encontrado (recomendado v22 LTS). Mantendo versao atual."
    return 0
  fi

  escrever_info "Instalando Node.js 22 LTS..."
  if [ "$so_tipo" = "macos" ]; then
    brew install node@22
    brew link --overwrite --force node@22 >/dev/null 2>&1 || true
    export PATH="$(brew --prefix node@22)/bin:$PATH"
  else
    case "$gerenciador_pacotes" in
      apt)
        curl -fsSL https://deb.nodesource.com/setup_22.x | executar_com_sudo bash -
        executar_com_sudo apt-get install -y nodejs
        ;;
      dnf|yum)
        curl -fsSL https://rpm.nodesource.com/setup_22.x | executar_com_sudo bash -
        executar_com_sudo "$gerenciador_pacotes" install -y nodejs
        ;;
      pacman)
        executar_com_sudo pacman -S --noconfirm nodejs-lts-jod npm || instalar_node22_tarball_linux
        ;;
      zypper)
        executar_com_sudo zypper --non-interactive install nodejs22 npm22 || instalar_node22_tarball_linux
        ;;
      apk)
        executar_com_sudo apk add --no-cache nodejs npm
        ;;
      *)
        instalar_node22_tarball_linux
        ;;
    esac
  fi

  if [ "$(versao_major_node)" -lt 22 ]; then
    instalar_node22_tarball_linux
  fi
  escrever_ok "Node.js pronto: $(node -v)"
}

instalar_docker() {
  if comando_existe docker; then
    escrever_ok "Docker ja instalado: $(docker --version)"
    return 0
  fi

  escrever_info "Instalando Docker..."
  if [ "$so_tipo" = "macos" ]; then
    brew install --cask docker
    escrever_ok "Docker Desktop instalado. Sera iniciado na etapa do Supabase."
    return 0
  fi

  case "$gerenciador_pacotes" in
    apt|dnf|yum)
      curl -fsSL https://get.docker.com | executar_com_sudo sh
      ;;
    pacman)
      executar_com_sudo pacman -S --noconfirm docker docker-compose
      ;;
    zypper)
      executar_com_sudo zypper --non-interactive install docker docker-compose
      ;;
    apk)
      executar_com_sudo apk add --no-cache docker docker-cli-compose
      ;;
    *)
      escrever_erro "Nao foi possivel instalar Docker automaticamente neste sistema."
      return 1
      ;;
  esac

  if comando_existe systemctl; then
    executar_com_sudo systemctl enable --now docker || true
  fi

  if [ "${EUID:-$(id -u)}" -ne 0 ] && comando_existe usermod; then
    executar_com_sudo usermod -aG docker "$USER" || true
    escrever_aviso "Usuario '$USER' adicionado ao grupo docker (pode exigir novo login se comandos docker falharem sem sudo)."
  fi
  escrever_ok "Docker instalado."
}

etapa_02_dependencias_sistema() {
  escrever_titulo "02. Preparando Gerenciador de Pacotes"
  if [ "$so_tipo" = "macos" ]; then
    garantir_homebrew_macos
  else
    instalar_base_linux
  fi
}

etapa_03_prerequisitos() {
  escrever_titulo "03. Verificando e Instalando Pre-requisitos (Git, Node.js 22, Docker)"
  instalar_git
  instalar_node22
  instalar_docker
}

etapa_04_configurar_projeto() {
  escrever_titulo "04. Configurando Repositorio, .env e Dependencias"
  local dir_repo=""
  if dir_repo="$(resolver_caminho_repositorio "$diretorio_raiz_padrao")"; then
    escrever_ok "Usando repositorio em: $dir_repo"
  else
    local destino="$HOME/agendamento_ti_escolas"
    escrever_info "Clonando repositorio para: $destino"
    git clone "$url_repositorio" "$destino"
    dir_repo="$destino"
  fi

  cd "$dir_repo"
  if [ ! -f ".env" ] && [ -f ".env.example" ]; then
    cp .env.example .env
    escrever_ok "Arquivo .env criado a partir de .env.example."
  elif [ -f ".env" ]; then
    escrever_ok "Arquivo .env ja existente."
  fi

  escrever_info "Instalando dependencias com npm ci..."
  npm ci
  escrever_ok "Dependencias instaladas com sucesso."
}

aguardar_docker() {
  if docker info >/dev/null 2>&1; then
    escrever_ok "Docker daemon pronto."
    return 0
  fi

  if [ "$so_tipo" = "macos" ]; then
    escrever_info "Iniciando Docker Desktop..."
    open -a Docker || true
  elif comando_existe systemctl; then
    executar_com_sudo systemctl start docker || true
  fi

  local tentativa=0
  local max_tentativas=36
  while [ "$tentativa" -lt "$max_tentativas" ]; do
    sleep 5
    tentativa=$((tentativa + 1))
    if docker info >/dev/null 2>&1; then
      escrever_ok "Docker daemon pronto."
      return 0
    fi
    escrever_info "Aguardando Docker daemon responder ($tentativa/$max_tentativas)..."
  done

  escrever_erro "Docker daemon nao respondeu a tempo. Inicie o Docker manualmente e tente novamente."
  return 1
}

etapa_05_subir_supabase() {
  escrever_titulo "05. Iniciando Docker, Supabase Local e Seed"
  local dir_repo
  dir_repo="$(resolver_caminho_repositorio "$diretorio_raiz_padrao")"
  cd "$dir_repo"

  aguardar_docker

  escrever_info "Subindo Supabase local (npx supabase start)..."
  npx supabase start
  escrever_ok "Supabase local ativo."

  escrever_info "Aplicando migracoes e seed (npm run reset)..."
  npm run reset
  escrever_ok "Banco local resetado e populado com sucesso."

  if [ "$sem_iniciar" = "false" ]; then
    escrever_info "Iniciando aplicacao em http://localhost:5173..."
    if [ "$so_tipo" = "macos" ]; then
      open "http://localhost:5173" >/dev/null 2>&1 || true
    elif comando_existe xdg-open && [ -n "${DISPLAY:-}${WAYLAND_DISPLAY:-}" ]; then
      xdg-open "http://localhost:5173" >/dev/null 2>&1 || true
    fi
    npm run dev
  fi
}

iniciar_log
detectar_sistema_operacional

if [ "$somente_diagnostico" = "true" ]; then
  etapa_01_diagnostico
  exit 0
fi

[ "$etapa_inicial" -le 1 ] && etapa_01_diagnostico
[ "$etapa_inicial" -le 2 ] && etapa_02_dependencias_sistema
[ "$etapa_inicial" -le 3 ] && etapa_03_prerequisitos
[ "$etapa_inicial" -le 4 ] && etapa_04_configurar_projeto
[ "$etapa_inicial" -le 5 ] && etapa_05_subir_supabase
