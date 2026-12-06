param(
  [ValidateRange(1, 6)]
  [int]$EtapaInicial = 1,
  [switch]$SemPausa
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

. (Join-Path $PSScriptRoot 'windows_comum.ps1')

$ArgsProprios = @()
if ($EtapaInicial -ne 1) { $ArgsProprios += @('-EtapaInicial', "$EtapaInicial") }
if ($SemPausa) { $ArgsProprios += '-SemPausa' }

Garantir-Administrador -CaminhoScript $PSCommandPath -ArgumentosExtras $ArgsProprios
$CaminhoLog = Inicializar-Log -NomeBase 'instalacao_completa'

$Etapas = @(
  @{ Numero = 1; Arquivo = '01_diagnostico_windows.ps1'; Descricao = 'Diagnostico do ambiente' },
  @{ Numero = 2; Arquivo = '02_habilitar_wsl2.ps1'; Descricao = 'Verificacao e habilitacao do WSL2' },
  @{ Numero = 3; Arquivo = '03_instalar_prerequisitos.ps1'; Descricao = 'Pre-requisitos (Git, Node.js, Docker)' },
  @{ Numero = 4; Arquivo = '04_configurar_projeto.ps1'; Descricao = 'Repositorio, .env e npm ci' },
  @{ Numero = 5; Arquivo = '05_subir_supabase.ps1'; Descricao = 'Docker, Supabase local e seed' },
  @{ Numero = 6; Arquivo = '06_iniciar_aplicacao.ps1'; Descricao = 'Servidor web local' }
)

$CodigoSaida = 0

try {
  Escrever-Titulo 'Instalador Windows - Sistema de Agendamento de TI'
  Escrever-Info "Log desta execucao: $CaminhoLog"
  if ($EtapaInicial -gt 1) {
    Escrever-Info "Iniciando a partir da etapa $EtapaInicial."
  }

  foreach ($Etapa in $Etapas) {
    if ($Etapa.Numero -lt $EtapaInicial) {
      continue
    }

    $CaminhoEtapa = Join-Path $PSScriptRoot $Etapa.Arquivo
    if (-not (Test-Path $CaminhoEtapa)) {
      throw "Script da etapa $($Etapa.Numero) nao encontrado: $CaminhoEtapa"
    }

    $global:LASTEXITCODE = 0
    & $CaminhoEtapa -SemPausa
    $CodigoEtapa = $LASTEXITCODE

    if ($CodigoEtapa -eq 3010) {
      Write-Host ''
      Escrever-Aviso 'Reinicializacao do Windows necessaria para continuar.'
      Escrever-Aviso 'Reinicie o computador e execute instalar_windows.cmd novamente.'
      $CodigoSaida = 3010
      break
    }

    if ($CodigoEtapa -ne 0) {
      throw "A etapa $($Etapa.Numero) ($($Etapa.Descricao)) falhou com codigo $CodigoEtapa. Consulte o log: $CaminhoLog"
    }
  }
} catch {
  Escrever-Erro $_.Exception.Message
  Escrever-Info "Voce pode reexecutar apenas a etapa que falhou em scripts\ ou conferir o log em: $CaminhoLog"
  $CodigoSaida = 1
} finally {
  Finalizar-Log
  Pausar-Tela -SemPausa:$SemPausa
}

exit $CodigoSaida
