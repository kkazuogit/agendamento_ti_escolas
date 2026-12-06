# Biblioteca compartilhada para os scripts de instalacao no Windows
# Uso interno via dot-sourcing: . (Join-Path $PSScriptRoot 'windows_comum.ps1')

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

function Atualizar-PathSessao {
  $PathMaquina = [System.Environment]::GetEnvironmentVariable('Path', 'Machine')
  $PathUsuario = [System.Environment]::GetEnvironmentVariable('Path', 'User')
  $Partes = @()
  if ($PathMaquina) { $Partes += $PathMaquina }
  if ($PathUsuario) { $Partes += $PathUsuario }
  $env:Path = ($Partes -join ';')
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
      & $Comando @Argumentos *> $null
    } else {
      & $Comando @Argumentos
    }
    $Codigo = $LASTEXITCODE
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
