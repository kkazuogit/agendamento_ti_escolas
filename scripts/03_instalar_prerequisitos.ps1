param([switch]$SemPausa)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

. (Join-Path $PSScriptRoot 'windows_comum.ps1')
Garantir-Administrador -CaminhoScript $PSCommandPath -ArgumentosExtras $(if ($SemPausa) { @('-SemPausa') } else { @() })
Inicializar-Log -NomeBase '03_prerequisitos' | Out-Null

function Tentar-InstalarWinget {
  param(
    [string]$IdPacote,
    [string]$NomeExibicao
  )

  if (-not (Comando-Existe 'winget')) {
    return $false
  }

  Escrever-Info "Instalando $NomeExibicao via winget ($IdPacote)..."
  $Codigo = Executar-ComandoNativo -Comando 'winget' -Argumentos @(
    'install', '--id', $IdPacote, '--exact', '--silent',
    '--accept-package-agreements', '--accept-source-agreements'
  )

  # -1978335189 = pacote ja instalado e atualizado no catalogo winget
  if ($Codigo -eq 0 -or $Codigo -eq -1978335189) {
    Atualizar-PathSessao
    Escrever-Ok "$NomeExibicao instalado/atualizado via winget."
    return $true
  }

  Escrever-Aviso "winget falhou ao instalar $NomeExibicao (codigo $Codigo). Tentando metodo alternativo..."
  return $false
}

function Tentar-InstalarChoco {
  param(
    [string]$NomePacote,
    [string]$NomeExibicao
  )

  if (-not (Comando-Existe 'choco')) {
    return $false
  }

  Escrever-Info "Instalando $NomeExibicao via Chocolatey ($NomePacote)..."
  $Codigo = Executar-ComandoNativo -Comando 'choco' -Argumentos @('install', $NomePacote, '-y', '--no-progress')
  if ($Codigo -eq 0 -or $Codigo -eq 3010) {
    Atualizar-PathSessao
    Escrever-Ok "$NomeExibicao instalado via Chocolatey."
    return $true
  }

  Escrever-Aviso "Chocolatey falhou ao instalar $NomeExibicao (codigo $Codigo). Tentando download direto..."
  return $false
}

function Instalar-GitDireto {
  param([string]$Arquitetura)

  Escrever-Info 'Obtendo ultima versao oficial do Git for Windows...'
  $Headers = @{ 'User-Agent' = 'agendamento_ti_escolas' }
  $Release = Invoke-RestMethod -Uri 'https://api.github.com/repos/git-for-windows/git/releases/latest' -Headers $Headers -UseBasicParsing

  $PadraoAsset = switch ($Arquitetura) {
    'arm64' { '^Git-.*-arm64\.exe$' }
    'x86' { '^Git-.*-32-bit\.exe$' }
    default { '^Git-.*-64-bit\.exe$' }
  }

  $Asset = $Release.assets | Where-Object { $_.name -match $PadraoAsset } | Select-Object -First 1
  if (-not $Asset) {
    throw "Instalador do Git nao encontrado para arquitetura $Arquitetura."
  }

  $Instalador = Join-Path $env:TEMP $Asset.name
  try {
    Baixar-Arquivo -Url $Asset.browser_download_url -Destino $Instalador
    Escrever-Info 'Executando instalador silencioso do Git...'
    $Codigo = Executar-InstaladorAguardando -Arquivo $Instalador -Argumentos @(
      '/VERYSILENT', '/NORESTART', '/NOCANCEL', '/SP-', '/CLOSEAPPLICATIONS', '/RESTARTAPPLICATIONS'
    )
    if ($Codigo -ne 0) {
      throw "Instalador do Git retornou codigo $Codigo."
    }
    Atualizar-PathSessao
    Escrever-Ok 'Git instalado via instalador oficial.'
  } finally {
    if (Test-Path $Instalador) { Remove-Item $Instalador -Force -ErrorAction SilentlyContinue }
  }
}

function Instalar-Node22Direto {
  param([string]$Arquitetura)

  Escrever-Info 'Obtendo ultima versao do Node.js 22 LTS em nodejs.org...'
  $Indice = Invoke-RestMethod -Uri 'https://nodejs.org/dist/index.json' -UseBasicParsing
  $Versao22 = $Indice | Where-Object { $_.version -match '^v22\.' } | Select-Object -First 1
  if (-not $Versao22) {
    throw 'Nao foi possivel localizar uma versao v22.x em nodejs.org/dist/index.json.'
  }

  $Sufixo = switch ($Arquitetura) {
    'arm64' { 'arm64' }
    'x86' { 'x86' }
    default { 'x64' }
  }

  $Tag = $Versao22.version
  $NomeMsi = "node-$Tag-$Sufixo.msi"
  $UrlMsi = "https://nodejs.org/dist/$Tag/$NomeMsi"
  $DestinoMsi = Join-Path $env:TEMP $NomeMsi

  try {
    Baixar-Arquivo -Url $UrlMsi -Destino $DestinoMsi
    Escrever-Info "Instalando Node.js $Tag ($Sufixo)..."
    $Codigo = Executar-InstaladorAguardando -Arquivo 'msiexec.exe' -Argumentos @('/i', "`"$DestinoMsi`"", '/qn', '/norestart')
    if ($Codigo -ne 0 -and $Codigo -ne 3010) {
      throw "Instalador MSI do Node.js retornou codigo $Codigo."
    }
    Atualizar-PathSessao
    Escrever-Ok "Node.js $Tag instalado via MSI oficial."
  } finally {
    if (Test-Path $DestinoMsi) { Remove-Item $DestinoMsi -Force -ErrorAction SilentlyContinue }
  }
}

function Instalar-DockerDesktopDireto {
  param($InfoSO)

  if ($InfoSO.Arquitetura -eq 'x86') {
    throw 'Docker Desktop requer arquitetura 64 bits (amd64 ou arm64).'
  }

  $SubArq = if ($InfoSO.Arquitetura -eq 'arm64') { 'arm64' } else { 'amd64' }
  if ($InfoSO.Build -lt 19045 -and $SubArq -eq 'amd64') {
    Escrever-Aviso "Windows Build $($InfoSO.Build) detectado (< 19045). Usando Docker Desktop 4.38.0 compativel com Windows 10 21H2 / LTSC."
    $UrlDocker = 'https://desktop.docker.com/win/main/amd64/181591/Docker%20Desktop%20Installer.exe'
  } else {
    $UrlDocker = "https://desktop.docker.com/win/main/$SubArq/Docker%20Desktop%20Installer.exe"
  }
  $Instalador = Join-Path $env:TEMP 'DockerDesktopInstaller.exe'

  try {
    Baixar-Arquivo -Url $UrlDocker -Destino $Instalador
    Escrever-Info 'Executando instalador silencioso do Docker Desktop (pode levar alguns minutos)...'
    $ArgsDocker = @('install', '--quiet', '--accept-license')
    if ($InfoSO.SuportaWsl2) {
      $ArgsDocker += '--backend=wsl-2'
    }
    $Codigo = Executar-InstaladorAguardando -Arquivo $Instalador -Argumentos $ArgsDocker
    if ($Codigo -ne 0 -and $Codigo -ne 3010) {
      throw "Instalador do Docker Desktop retornou codigo $Codigo."
    }
    Atualizar-PathSessao
    Escrever-Ok 'Docker Desktop instalado via instalador oficial.'
  } finally {
    if (Test-Path $Instalador) { Remove-Item $Instalador -Force -ErrorAction SilentlyContinue }
  }
}

$CodigoSaida = 0

try {
  Escrever-Titulo '03. Verificando e Instalando Pre-requisitos (Git, Node.js, Docker)'

  Atualizar-PathSessao
  $InfoSO = Obter-InfoSistemaWindows
  Escrever-Info "Sistema: $($InfoSO.Nome) (Build $($InfoSO.Build), $($InfoSO.Arquitetura))"

  if (-not (Comando-Existe 'winget')) {
    Escrever-Aviso 'winget indisponivel neste Windows. Usando Chocolatey ou download direto oficial.'
  }

  if (-not (Comando-Existe 'git')) {
    $OkGit = Tentar-InstalarWinget -IdPacote 'Git.Git' -NomeExibicao 'Git'
    if (-not $OkGit) { $OkGit = Tentar-InstalarChoco -NomePacote 'git' -NomeExibicao 'Git' }
    if (-not $OkGit) { Instalar-GitDireto -Arquitetura $InfoSO.Arquitetura }
    if (-not (Comando-Existe 'git')) { throw 'Git foi instalado, mas comando git ainda nao esta disponivel no PATH.' }
  } else {
    Escrever-Ok "Git ja instalado: $(& git --version 2>$null)"
  }

  $InstalarNode = $true
  if (Comando-Existe 'node') {
    $VersaoNode = (& node -v 2>$null).Trim()
    if ($VersaoNode -match '^v(\d+)\.') {
      $Major = [int]$Matches[1]
      if ($Major -eq 22) {
        Escrever-Ok "Node.js $VersaoNode ja instalado."
        $InstalarNode = $false
      } elseif ($Major -gt 22) {
        Escrever-Aviso "Node.js $VersaoNode encontrado (o projeto recomenda v22 LTS). Mantendo versao atual para evitar conflitos."
        $InstalarNode = $false
      } else {
        Escrever-Aviso "Node.js $VersaoNode e inferior a v22. Instalando Node.js 22 LTS..."
      }
    }
  }
  if ($InstalarNode) {
    $OkNode = Tentar-InstalarWinget -IdPacote 'OpenJS.NodeJS.LTS' -NomeExibicao 'Node.js LTS'
    if (-not $OkNode) { $OkNode = Tentar-InstalarChoco -NomePacote 'nodejs-lts' -NomeExibicao 'Node.js LTS' }
    if (-not $OkNode) { Instalar-Node22Direto -Arquitetura $InfoSO.Arquitetura }
    if (-not (Comando-Existe 'node')) { throw 'Node.js foi instalado, mas comando node ainda nao esta disponivel no PATH.' }
  }

  $DockerExe = Join-Path $env:ProgramFiles 'Docker\Docker\Docker Desktop.exe'
  if (-not (Comando-Existe 'docker') -and -not (Test-Path $DockerExe)) {
    $OkDocker = Tentar-InstalarWinget -IdPacote 'Docker.DockerDesktop' -NomeExibicao 'Docker Desktop'
    if (-not $OkDocker) { $OkDocker = Tentar-InstalarChoco -NomePacote 'docker-desktop' -NomeExibicao 'Docker Desktop' }
    if (-not $OkDocker) { Instalar-DockerDesktopDireto -InfoSO $InfoSO }
    Escrever-Aviso 'Docker Desktop foi instalado agora. Recomenda-se reiniciar o Windows antes de continuar.'
    $CodigoSaida = 3010
  } else {
    Escrever-Ok 'Docker Desktop ja instalado.'
  }
} catch {
  Escrever-Erro "Falha na etapa 03 (Pre-requisitos): $($_.Exception.Message)"
  $CodigoSaida = 1
} finally {
  Finalizar-Log
  Pausar-Tela -SemPausa:$SemPausa
}

exit $CodigoSaida
