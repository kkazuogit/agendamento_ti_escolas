# Biblioteca compartilhada para os scripts de instalacao no Windows
# Uso interno via dot-sourcing: . (Join-Path $PSScriptRoot 'windows_comum.ps1')

try {
  [Console]::OutputEncoding = [System.Text.Encoding]::UTF8
} catch {
  # Ignora em sessoes sem console interativo
}

try {
  [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12 -bor [Net.SecurityProtocolType]::Tls13
} catch {
  try {
    [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
  } catch {
    # Ignora caso Tls12 nao esteja disponivel
  }
}

$ProgressPreference = 'SilentlyContinue'

$script:RaizProjetoPadrao = Split-Path -Parent $PSScriptRoot
$script:ArquivoLogAtual = $null
$script:TranscricaoAtiva = $false

function Inicializar-Log {
  param(
    [string]$NomeBase = 'instalacao',
    [string]$DiretorioBase = $script:RaizProjetoPadrao
  )

  if ($script:ArquivoLogAtual) {
    return $script:ArquivoLogAtual
  }

  $PastaLogs = Join-Path $DiretorioBase 'logs'
  if (-not (Test-Path $PastaLogs)) {
    New-Item -ItemType Directory -Path $PastaLogs -Force | Out-Null
  }

  $Carimbo = Get-Date -Format 'yyyyMMdd_HHmmss'
  $script:ArquivoLogAtual = Join-Path $PastaLogs "${NomeBase}_${Carimbo}.log"

  try {
    Start-Transcript -Path $script:ArquivoLogAtual -Append -Force | Out-Null
    $script:TranscricaoAtiva = $true
  } catch {
    # Se uma transcricao ja estiver ativa na sessao pai, apenas segue usando-a
    $script:TranscricaoAtiva = $false
  }

  Write-Host "[LOG] Gravando log em: $script:ArquivoLogAtual" -ForegroundColor DarkGray
  return $script:ArquivoLogAtual
}

function Finalizar-Log {
  if ($script:TranscricaoAtiva) {
    try {
      Stop-Transcript | Out-Null
    } catch {
      # Ignora se ja encerrada
    }
    $script:TranscricaoAtiva = $false
  }
}

function Escrever-Titulo {
  param([string]$Texto)
  Write-Host "`n============================================================" -ForegroundColor Cyan
  Write-Host "  $Texto" -ForegroundColor Cyan
  Write-Host "============================================================" -ForegroundColor Cyan
}

function Escrever-Info {
  param([string]$Texto)
  Write-Host "[INFO] $Texto" -ForegroundColor Gray
}

function Escrever-Ok {
  param([string]$Texto)
  Write-Host "[OK]   $Texto" -ForegroundColor Green
}

function Escrever-Aviso {
  param([string]$Texto)
  Write-Host "[AVISO] $Texto" -ForegroundColor Yellow
}

function Escrever-Erro {
  param([string]$Texto)
  Write-Host "[ERRO] $Texto" -ForegroundColor Red
}

function Pausar-Tela {
  param(
    [switch]$SemPausa,
    [string]$Mensagem = 'Pressione ENTER para fechar esta janela'
  )

  if ($SemPausa) {
    return
  }

  Write-Host ''
  try {
    Read-Host $Mensagem | Out-Null
  } catch {
    # Fallback caso stdin nao esteja disponivel
    Start-Sleep -Seconds 5
  }
}

function Testar-Administrador {
  $Identidade = [Security.Principal.WindowsIdentity]::GetCurrent()
  $Principal = New-Object Security.Principal.WindowsPrincipal($Identidade)
  return $Principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
}

function Garantir-Administrador {
  param(
    [string]$CaminhoScript,
    [string[]]$ArgumentosExtras = @()
  )

  if (Testar-Administrador) {
    return
  }

  Escrever-Aviso 'Este script precisa de permissao de Administrador (UAC).'
  Escrever-Info 'Reabrindo em uma janela elevada do PowerShell...'

  $ArgsElevacao = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $CaminhoScript) + $ArgumentosExtras
  try {
    Start-Process -FilePath 'powershell.exe' -ArgumentList $ArgsElevacao -Verb RunAs
    exit 0
  } catch {
    Escrever-Erro "Nao foi possivel obter permissao de Administrador: $($_.Exception.Message)"
    Pausar-Tela
    exit 1
  }
}

function Adicionar-CaminhosPadraoSessao {
  $CaminhosCandidatos = @(
    (Join-Path $env:ProgramFiles 'Git\cmd'),
    (Join-Path ${env:ProgramFiles(x86)} 'Git\cmd'),
    (Join-Path $env:LOCALAPPDATA 'Programs\Git\cmd'),
    (Join-Path $env:ProgramFiles 'nodejs'),
    (Join-Path $env:ProgramFiles 'Docker\Docker\resources\bin'),
    (Join-Path $env:ProgramData 'chocolatey\bin')
  )

  $Atuais = @($env:Path -split ';' | Where-Object { $_ })
  foreach ($Caminho in $CaminhosCandidatos) {
    if ($Caminho -and (Test-Path $Caminho) -and ($Atuais -notcontains $Caminho)) {
      $Atuais += $Caminho
    }
  }
  $env:Path = ($Atuais -join ';')
}

function Atualizar-PathSessao {
  $PathMaquina = [System.Environment]::GetEnvironmentVariable('Path', 'Machine')
  $PathUsuario = [System.Environment]::GetEnvironmentVariable('Path', 'User')
  $Partes = @()
  if ($PathMaquina) { $Partes += $PathMaquina }
  if ($PathUsuario) { $Partes += $PathUsuario }
  $env:Path = ($Partes -join ';')
  Adicionar-CaminhosPadraoSessao
}

function Obter-InfoSistemaWindows {
  $Sistema = Get-CimInstance -ClassName Win32_OperatingSystem
  $Registro = Get-ItemProperty -Path 'HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion' -ErrorAction SilentlyContinue

  $Build = [int]$Sistema.BuildNumber
  $Caption = [string]$Sistema.Caption
  $Edicao = if ($Registro -and $Registro.EditionID) { [string]$Registro.EditionID } else { 'Desconhecida' }

  $VersaoExibicao = 'Desconhecida'
  if ($Registro -and $Registro.PSObject.Properties['DisplayVersion'] -and $Registro.DisplayVersion) {
    $VersaoExibicao = [string]$Registro.DisplayVersion
  } elseif ($Registro -and $Registro.PSObject.Properties['ReleaseId'] -and $Registro.ReleaseId) {
    $VersaoExibicao = [string]$Registro.ReleaseId
  }

  $ArqBruta = [string]$env:PROCESSOR_ARCHITECTURE
  if ($env:PROCESSOR_ARCHITEW6432) {
    $ArqBruta = [string]$env:PROCESSOR_ARCHITEW6432
  }
  $Arquitetura = switch -Regex ($ArqBruta) {
    'ARM64' { 'arm64'; break }
    'AMD64|x64' { 'amd64'; break }
    default { 'x86' }
  }

  $Virtualizacao = $null
  try {
    $Proc = Get-CimInstance -ClassName Win32_Processor -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($Proc -and $null -ne $Proc.VirtualizationFirmwareEnabled) {
      $Virtualizacao = [bool]$Proc.VirtualizationFirmwareEnabled
    }
  } catch {
    $Virtualizacao = $null
  }

  $EhLTSC = ($Caption -match 'LTSC|LTSB') -or ($Edicao -match 'EnterpriseS')
  $EhWindows11 = ($Build -ge 22000)
  $EhServer = ($Sistema.ProductType -ne 1)

  return [PSCustomObject]@{
    Nome                    = $Caption
    Edicao                  = $Edicao
    VersaoExibicao          = $VersaoExibicao
    Build                   = $Build
    Arquitetura             = $Arquitetura
    EhWindows11             = $EhWindows11
    EhLTSC                  = $EhLTSC
    EhServer                = $EhServer
    SuportaWsl2             = ($Build -ge 18362)
    SuportaWsl2Nativo       = ($Build -ge 19041)
    VirtualizacaoHabilitada = $Virtualizacao
  }
}

function Baixar-Arquivo {
  param(
    [Parameter(Mandatory = $true)][string]$Url,
    [Parameter(Mandatory = $true)][string]$Destino
  )

  $PastaDestino = Split-Path -Parent $Destino
  if ($PastaDestino -and -not (Test-Path $PastaDestino)) {
    New-Item -ItemType Directory -Path $PastaDestino -Force | Out-Null
  }

  Escrever-Info "Baixando: $Url"
  $Baixou = $false

  if (Comando-Existe 'curl.exe') {
    $CodigoCurl = Executar-ComandoNativo -Comando 'curl.exe' -Argumentos @(
      '-f', '-s', '-S', '-L', '--retry', '3', '--retry-delay', '2', '-o', $Destino, $Url
    )
    if ($CodigoCurl -eq 0 -and (Test-Path $Destino) -and ((Get-Item $Destino).Length -gt 0)) {
      $Baixou = $true
    } else {
      Escrever-Aviso "curl.exe falhou (codigo $CodigoCurl). Tentando Invoke-WebRequest..."
    }
  }

  if (-not $Baixou) {
    Invoke-WebRequest -Uri $Url -OutFile $Destino -UseBasicParsing
  }

  if (-not (Test-Path $Destino) -or ((Get-Item $Destino).Length -eq 0)) {
    throw "Download vazio ou falhou para: $Url"
  }
}

function Testar-Wsl2Ativo {
  if (-not (Comando-Existe 'wsl.exe')) {
    return $false
  }

  $CodStatus = Executar-ComandoNativo -Comando 'wsl.exe' -Argumentos @('--status') -Silencioso
  if ($CodStatus -eq 0) {
    return $true
  }

  # Em builds antigos do Windows 10 (ex.: LTSC sem atualizacao da Store), wsl --status pode nao existir.
  try {
    $RecursoWsl = Get-WindowsOptionalFeature -Online -FeatureName 'Microsoft-Windows-Subsystem-Linux' -ErrorAction SilentlyContinue
    $RecursoVm = Get-WindowsOptionalFeature -Online -FeatureName 'VirtualMachinePlatform' -ErrorAction SilentlyContinue
    if ($RecursoWsl -and $RecursoVm -and $RecursoWsl.State -eq 'Enabled' -and $RecursoVm.State -eq 'Enabled') {
      $CodSet = Executar-ComandoNativo -Comando 'wsl.exe' -Argumentos @('--set-default-version', '2') -Silencioso
      return ($CodSet -eq 0)
    }
  } catch {
    # Ignora se Get-WindowsOptionalFeature falhar sem elevacao
  }

  return $false
}

function Comando-Existe {
  param([string]$Nome)
  return [bool](Get-Command $Nome -ErrorAction SilentlyContinue)
}

function Executar-ComandoNativo {
  param(
    [Parameter(Mandatory = $true)][string]$Comando,
    [string[]]$Argumentos = @(),
    [switch]$Silencioso
  )

  # Em Windows PowerShell 5.1, $ErrorActionPreference = 'Stop' transforma qualquer
  # escrita em stderr de comandos nativos (git, npm, winget, wsl, docker) em erro fatal.
  $PreferenciaAnterior = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'
  $Codigo = 0

  try {
    if ($Silencioso) {
      & $Comando @Argumentos 2>$null | Out-Null
    } else {
      & $Comando @Argumentos 2>&1 | Out-Host
    }
    $Codigo = [int]$LASTEXITCODE
  } catch {
    if (-not $Silencioso) {
      Escrever-Aviso "Saida de erro ao executar '$Comando': $($_.Exception.Message)"
    }
    if ($LASTEXITCODE -ne 0) {
      $Codigo = $LASTEXITCODE
    } else {
      $Codigo = 1
    }
  } finally {
    $ErrorActionPreference = $PreferenciaAnterior
  }

  return $Codigo
}

function Executar-InstaladorAguardando {
  param(
    [Parameter(Mandatory = $true)][string]$Arquivo,
    [string[]]$Argumentos = @()
  )

  $Proc = Start-Process -FilePath $Arquivo -ArgumentList $Argumentos -Wait -PassThru
  return [int]$Proc.ExitCode
}

function Resolver-CaminhoRepositorio {
  $RaizCandidata = Split-Path -Parent $PSScriptRoot
  if (
    $RaizCandidata -and
    (Test-Path (Join-Path $RaizCandidata 'package.json')) -and
    (Test-Path (Join-Path $RaizCandidata 'supabase\config.toml'))
  ) {
    return $RaizCandidata
  }

  $PastaPadrao = Join-Path $env:USERPROFILE 'agendamento_ti_escolas'
  if (
    (Test-Path (Join-Path $PastaPadrao 'package.json')) -and
    (Test-Path (Join-Path $PastaPadrao 'supabase\config.toml'))
  ) {
    return $PastaPadrao
  }

  return $null
}
