param([switch]$SemPausa)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

. (Join-Path $PSScriptRoot 'windows_comum.ps1')
Garantir-Administrador -CaminhoScript $PSCommandPath -ArgumentosExtras $(if ($SemPausa) { @('-SemPausa') } else { @() })
Inicializar-Log -NomeBase '03_prerequisitos' | Out-Null

function Instalar-PacoteWinget {
  param(
    [string]$IdPacote,
    [string]$NomeExibicao
  )

  Escrever-Info "Instalando $NomeExibicao via winget ($IdPacote)..."
  $Codigo = Executar-ComandoNativo -Comando 'winget' -Argumentos @(
    'install', '--id', $IdPacote, '--exact', '--silent',
    '--accept-package-agreements', '--accept-source-agreements'
  )

  # -1978335189 = pacote ja instalado e atualizado no catalogo winget
  if ($Codigo -ne 0 -and $Codigo -ne -1978335189) {
    throw "Falha ao instalar $NomeExibicao (codigo winget: $Codigo)."
  }

  Atualizar-PathSessao
  Escrever-Ok "$NomeExibicao processado com sucesso."
}

$CodigoSaida = 0

try {
  Escrever-Titulo '03. Verificando e Instalando Pre-requisitos (Git, Node.js, Docker)'

  if (-not (Comando-Existe 'winget')) {
    throw 'winget nao encontrado. Atualize o "Instalador de Aplicativo" pela Microsoft Store e tente novamente.'
  }

  if (-not (Comando-Existe 'git')) {
    Instalar-PacoteWinget -IdPacote 'Git.Git' -NomeExibicao 'Git'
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
        Escrever-Aviso "Node.js $VersaoNode e inferior a v22. Instalando Node.js LTS..."
      }
    }
  }
  if ($InstalarNode) {
    Instalar-PacoteWinget -IdPacote 'OpenJS.NodeJS.LTS' -NomeExibicao 'Node.js LTS'
  }

  $DockerExe = Join-Path $env:ProgramFiles 'Docker\Docker\Docker Desktop.exe'
  if (-not (Comando-Existe 'docker') -and -not (Test-Path $DockerExe)) {
    Instalar-PacoteWinget -IdPacote 'Docker.DockerDesktop' -NomeExibicao 'Docker Desktop'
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
