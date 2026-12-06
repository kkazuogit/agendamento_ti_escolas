param([switch]$SemPausa)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

. (Join-Path $PSScriptRoot 'windows_comum.ps1')
Garantir-Administrador -CaminhoScript $PSCommandPath -ArgumentosExtras $(if ($SemPausa) { @('-SemPausa') } else { @() })
Inicializar-Log -NomeBase '02_wsl2' | Out-Null

$CodigoSaida = 0

try {
  Escrever-Titulo '02. Verificando e Habilitando WSL2'

  $CodigoWsl = Executar-ComandoNativo -Comando 'wsl.exe' -Argumentos @('--status') -Silencioso
  if ($CodigoWsl -eq 0) {
    Escrever-Ok 'WSL2 ja esta ativo.'
  } else {
    $PrecisaReiniciar = $false

    Escrever-Info 'Habilitando recurso Microsoft-Windows-Subsystem-Linux...'
    $Cod1 = Executar-ComandoNativo -Comando 'dism.exe' -Argumentos @('/online', '/enable-feature', '/featurename:Microsoft-Windows-Subsystem-Linux', '/all', '/norestart')
    if ($Cod1 -eq 3010) { $PrecisaReiniciar = $true }
    elseif ($Cod1 -ne 0) { throw "dism.exe falhou ao habilitar WSL (codigo $Cod1)." }

    Escrever-Info 'Habilitando recurso VirtualMachinePlatform...'
    $Cod2 = Executar-ComandoNativo -Comando 'dism.exe' -Argumentos @('/online', '/enable-feature', '/featurename:VirtualMachinePlatform', '/all', '/norestart')
    if ($Cod2 -eq 3010) { $PrecisaReiniciar = $true }
    elseif ($Cod2 -ne 0) { throw "dism.exe falhou ao habilitar VirtualMachinePlatform (codigo $Cod2)." }

    $CodDefault = Executar-ComandoNativo -Comando 'wsl.exe' -Argumentos @('--set-default-version', '2') -Silencioso
    if ($CodDefault -ne 0) {
      $PrecisaReiniciar = $true
    }

    if ($PrecisaReiniciar) {
      Escrever-Aviso 'O Windows precisa ser reiniciado para concluir a habilitacao do WSL2.'
      Escrever-Aviso 'Reinicie o computador e execute novamente a partir da etapa 02 ou instalar_windows.cmd.'
      $CodigoSaida = 3010
    } else {
      Escrever-Ok 'Recursos do WSL2 habilitados.'
    }
  }
} catch {
  Escrever-Erro "Falha na etapa 02 (WSL2): $($_.Exception.Message)"
  $CodigoSaida = 1
} finally {
  Finalizar-Log
  Pausar-Tela -SemPausa:$SemPausa
}

exit $CodigoSaida
