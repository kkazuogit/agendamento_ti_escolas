# Instalador idempotente para Windows 11 Pro — Sistema de Agendamento de TI para Escolas
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$UrlRepositorio = 'https://github.com/kkazuogit/agendamento_ti_escolas.git'
$PastaPadrao = Join-Path $env:USERPROFILE 'agendamento_ti_escolas'
$UrlLocal = 'http://localhost:5173'

function Escrever-Titulo([string]$Texto) {
  Write-Host "`n============================================================" -ForegroundColor Cyan
  Write-Host "  $Texto" -ForegroundColor Cyan
  Write-Host "============================================================" -ForegroundColor Cyan
}

function Atualizar-PathSessao {
  $PathMaquina = [System.Environment]::GetEnvironmentVariable('Path', 'Machine')
  $PathUsuario = [System.Environment]::GetEnvironmentVariable('Path', 'User')
  $env:Path = "$PathMaquina;$PathUsuario"
}

function Comando-Existe([string]$Nome) {
  return [bool](Get-Command $Nome -ErrorAction SilentlyContinue)
}

function Garantir-Winget {
  if (-not (Comando-Existe 'winget')) {
    Write-Host '[ERRO] winget nao encontrado. Atualize o "Instalador de Aplicativo" pela Microsoft Store e tente novamente.' -ForegroundColor Red
    exit 1
  }
}

function Instalar-ViaWinget([string]$IdPacote, [string]$NomeExibicao) {
  Write-Host "Instalando $NomeExibicao via winget..." -ForegroundColor Yellow
  & winget install --id $IdPacote --exact --silent --accept-package-agreements --accept-source-agreements
  if ($LASTEXITCODE -ne 0 -and $LASTEXITCODE -ne -1978335189) {
    throw "Falha ao instalar $NomeExibicao (codigo winget: $LASTEXITCODE)."
  }
  Atualizar-PathSessao
}

function Verificar-HabilitarWsl2 {
  Escrever-Titulo '1. Verificando WSL2'
  $PrecisaReiniciar = $false

  try {
    & wsl.exe --status *> $null
    if ($LASTEXITCODE -eq 0) {
      Write-Host 'WSL2 ja esta ativo.' -ForegroundColor Green
      return $false
    }
  } catch {
    # Continua para habilitacao
  }

  Write-Host 'Habilitando recursos do WSL2 e Plataforma de Maquina Virtual...' -ForegroundColor Yellow
  & dism.exe /online /enable-feature /featurename:Microsoft-Windows-Subsystem-Linux /all /norestart
  if ($LASTEXITCODE -eq 3010) { $PrecisaReiniciar = $true }

  & dism.exe /online /enable-feature /featurename:VirtualMachinePlatform /all /norestart
  if ($LASTEXITCODE -eq 3010) { $PrecisaReiniciar = $true }

  try {
    & wsl.exe --set-default-version 2 *> $null
  } catch {
    $PrecisaReiniciar = $true
  }

  return $PrecisaReiniciar
}

function Garantir-PreRequisitos {
  Escrever-Titulo '2. Verificando Git, Node.js 22 LTS e Docker Desktop'
  Garantir-Winget
  $ReiniciarRecomendado = $false

  if (-not (Comando-Existe 'git')) {
    Instalar-ViaWinget 'Git.Git' 'Git'
  } else {
    Write-Host 'Git ja instalado.' -ForegroundColor Green
  }

  $NodeOk = $false
  if (Comando-Existe 'node') {
    $VersaoNode = (& node -v).Trim()
    if ($VersaoNode -match '^v22\.') {
      $NodeOk = $true
      Write-Host "Node.js $VersaoNode ja instalado." -ForegroundColor Green
    } else {
      Write-Host "Versao atual do Node.js ($VersaoNode) difere da v22 LTS. Instalando Node.js 22 LTS..." -ForegroundColor Yellow
    }
  }
  if (-not $NodeOk) {
    Instalar-ViaWinget 'OpenJS.NodeJS.LTS' 'Node.js 22 LTS'
  }

  $DockerExe = Join-Path $env:ProgramFiles 'Docker\Docker\Docker Desktop.exe'
  if (-not (Comando-Existe 'docker') -and -not (Test-Path $DockerExe)) {
    Instalar-ViaWinget 'Docker.DockerDesktop' 'Docker Desktop'
    $ReiniciarRecomendado = $true
  } else {
    Write-Host 'Docker Desktop ja instalado.' -ForegroundColor Green
  }

  return $ReiniciarRecomendado
}

function Resolver-DiretorioRepositorio {
  Escrever-Titulo '3. Localizando repositorio do projeto'
  $RaizCandidata = Split-Path -Parent $PSScriptRoot
  if (
    $RaizCandidata -and
    (Test-Path (Join-Path $RaizCandidata 'package.json')) -and
    (Test-Path (Join-Path $RaizCandidata 'supabase\config.toml'))
  ) {
    Write-Host "Usando repositorio atual: $RaizCandidata" -ForegroundColor Green
    return $RaizCandidata
  }

  if (Test-Path (Join-Path $PastaPadrao 'package.json')) {
    Write-Host "Repositorio ja existente em: $PastaPadrao" -ForegroundColor Green
    return $PastaPadrao
  }

  Write-Host "Clonando repositorio para: $PastaPadrao" -ForegroundColor Yellow
  & git clone $UrlRepositorio $PastaPadrao
  if ($LASTEXITCODE -ne 0) {
    throw 'Nao foi possivel clonar o repositorio do GitHub.'
  }
  return $PastaPadrao
}

function Aguardar-DockerDaemon {
  Escrever-Titulo '4. Aguardando Docker Desktop responder'
  $DockerExe = Join-Path $env:ProgramFiles 'Docker\Docker\Docker Desktop.exe'

  & docker info *> $null
  if ($LASTEXITCODE -eq 0) {
    Write-Host 'Docker daemon pronto.' -ForegroundColor Green
    return
  }

  if (Test-Path $DockerExe) {
    Write-Host 'Iniciando Docker Desktop...' -ForegroundColor Yellow
    Start-Process -FilePath $DockerExe
  }

  $Tentativas = 0
  $MaximoTentativas = 36
  while ($Tentativas -lt $MaximoTentativas) {
    Start-Sleep -Seconds 5
    & docker info *> $null
    if ($LASTEXITCODE -eq 0) {
      Write-Host 'Docker daemon pronto.' -ForegroundColor Green
      return
    }
    $Tentativas++
    Write-Host "Aguardando Docker Desktop inicializar ($Tentativas/$MaximoTentativas)..." -ForegroundColor DarkGray
  }

  Write-Host "`n[AVISO] O Docker Desktop ainda nao respondeu." -ForegroundColor Yellow
  Write-Host 'Abra o Docker Desktop manualmente, conclua o assistente inicial (se exibido) e execute instalar_windows.cmd novamente.' -ForegroundColor Yellow
  Read-Host 'Pressione Enter para encerrar'
  exit 0
}

try {
  $PrecisaReiniciarWsl = Verificar-HabilitarWsl2
  $DockerRecemInstalado = Garantir-PreRequisitos

  if ($PrecisaReiniciarWsl -or $DockerRecemInstalado) {
    Write-Host "`n[ACAO NECESSARIA] WSL2 ou Docker Desktop foi instalado/habilitado agora." -ForegroundColor Yellow
    Write-Host 'Reinicie o Windows para concluir a configuracao e execute instalar_windows.cmd novamente.' -ForegroundColor Yellow
    Read-Host 'Pressione Enter para fechar'
    exit 0
  }

  $DiretorioRepo = Resolver-DiretorioRepositorio
  Set-Location $DiretorioRepo

  Escrever-Titulo '5. Configurando ambiente e dependencias'
  if (-not (Test-Path '.env') -and (Test-Path '.env.example')) {
    Copy-Item '.env.example' '.env'
    Write-Host 'Arquivo .env criado a partir de .env.example.' -ForegroundColor Green
  } else {
    Write-Host 'Arquivo .env ja configurado.' -ForegroundColor Green
  }

  Write-Host 'Executando npm ci...' -ForegroundColor Yellow
  & npm ci
  if ($LASTEXITCODE -ne 0) {
    throw 'Falha ao executar npm ci.'
  }

  Aguardar-DockerDaemon

  Escrever-Titulo '6. Subindo Supabase local e aplicando seed'
  & npx supabase start
  if ($LASTEXITCODE -ne 0) {
    throw 'Falha ao iniciar o Supabase local.'
  }

  & npm run reset
  if ($LASTEXITCODE -ne 0) {
    throw 'Falha ao resetar o banco local com seed.'
  }

  Escrever-Titulo '7. Iniciando aplicacao web'
  Write-Host "Abrindo $UrlLocal no navegador padrao..." -ForegroundColor Green
  Start-Process $UrlLocal
  & npm run dev
} catch {
  Write-Host "`n[ERRO] $($_.Exception.Message)" -ForegroundColor Red
  exit 1
}
