param([switch]$SemPausa)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

. (Join-Path $PSScriptRoot 'windows_comum.ps1')
Inicializar-Log -NomeBase '01_diagnostico' | Out-Null

$CodigoSaida = 0

try {
  Escrever-Titulo '01. Diagnostico do Ambiente Windows'

  $Sistema = Get-CimInstance -ClassName Win32_OperatingSystem
  Escrever-Info "Sistema: $($Sistema.Caption) (Build $($Sistema.BuildNumber))"
  Escrever-Info "PowerShell: $($PSVersionTable.PSVersion)"
  Escrever-Info "ExecutionPolicy (CurrentUser): $(Get-ExecutionPolicy -Scope CurrentUser)"
  Escrever-Info "ExecutionPolicy (LocalMachine): $(Get-ExecutionPolicy -Scope LocalMachine)"

  if (Testar-Administrador) {
    Escrever-Ok 'Executando como Administrador.'
  } else {
    Escrever-Aviso 'Executando SEM permissao de Administrador (algumas etapas pedirao UAC).'
  }

  if (Comando-Existe 'winget') {
    $VersaoWinget = (& winget --version 2>$null)
    Escrever-Ok "winget encontrado ($VersaoWinget)."
  } else {
    Escrever-Erro 'winget NAO encontrado. Atualize o "Instalador de Aplicativo" na Microsoft Store.'
    $CodigoSaida = 1
  }

  $CodigoWsl = Executar-ComandoNativo -Comando 'wsl.exe' -Argumentos @('--status') -Silencioso
  if ($CodigoWsl -eq 0) {
    Escrever-Ok 'WSL2 ativo.'
  } else {
    Escrever-Aviso 'WSL2 ainda nao esta ativo ou precisa ser habilitado/reiniciado.'
  }

  if (Comando-Existe 'git') {
    Escrever-Ok "Git: $(& git --version 2>$null)"
  } else {
    Escrever-Aviso 'Git nao instalado.'
  }

  if (Comando-Existe 'node') {
    $VersaoNode = (& node -v 2>$null).Trim()
    if ($VersaoNode -match '^v22\.') {
      Escrever-Ok "Node.js: $VersaoNode (compativel com >=22 <23)."
    } else {
      Escrever-Aviso "Node.js: $VersaoNode (o projeto recomenda v22.x)."
    }
  } else {
    Escrever-Aviso 'Node.js nao instalado.'
  }

  $DockerExe = Join-Path $env:ProgramFiles 'Docker\Docker\Docker Desktop.exe'
  if (Comando-Existe 'docker') {
    $CodigoDocker = Executar-ComandoNativo -Comando 'docker' -Argumentos @('info') -Silencioso
    if ($CodigoDocker -eq 0) {
      Escrever-Ok 'Docker CLI e daemon respondendo.'
    } else {
      Escrever-Aviso 'Docker instalado, mas o daemon nao esta respondendo (Docker Desktop fechado?).'
    }
  } elseif (Test-Path $DockerExe) {
    Escrever-Aviso 'Docker Desktop instalado, mas comando docker nao esta no PATH desta sessao.'
  } else {
    Escrever-Aviso 'Docker Desktop nao instalado.'
  }

  $Repo = Resolver-CaminhoRepositorio
  if ($Repo) {
    Escrever-Ok "Repositorio encontrado em: $Repo"
    if (Test-Path (Join-Path $Repo '.env')) {
      Escrever-Ok 'Arquivo .env presente.'
    } else {
      Escrever-Aviso 'Arquivo .env ainda nao existe (sera criado a partir de .env.example na etapa 04).'
    }
    if (Test-Path (Join-Path $Repo 'node_modules')) {
      Escrever-Ok 'Pasta node_modules presente.'
    } else {
      Escrever-Aviso 'Pasta node_modules ausente (sera instalada na etapa 04).'
    }
  } else {
    Escrever-Aviso 'Repositorio nao localizado localmente (sera clonado na etapa 04).'
  }
} catch {
  Escrever-Erro "Falha no diagnostico: $($_.Exception.Message)"
  $CodigoSaida = 1
} finally {
  Finalizar-Log
  Pausar-Tela -SemPausa:$SemPausa
}

exit $CodigoSaida
