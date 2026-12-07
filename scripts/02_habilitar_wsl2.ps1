param([switch]$SemPausa)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

. (Join-Path $PSScriptRoot 'windows_comum.ps1')
Garantir-Administrador -CaminhoScript $PSCommandPath -ArgumentosExtras $(if ($SemPausa) { @('-SemPausa') } else { @() })
Inicializar-Log -NomeBase '02_wsl2' | Out-Null

$CodigoSaida = 0

try {
  Escrever-Titulo '02. Verificando e Habilitando WSL2'

  $InfoSO = Obter-InfoSistemaWindows
  Escrever-Info "Sistema detectado: $($InfoSO.Nome) (Build $($InfoSO.Build), $($InfoSO.Arquitetura))"

  if (-not $InfoSO.SuportaWsl2) {
    Escrever-Aviso "Build $($InfoSO.Build) nao suporta WSL2 (requer Windows 10 Build >= 18362, ex.: 21H2 / LTSC 2021 ou Windows 11)."
    if ($InfoSO.Edicao -notmatch '^Core') {
      Escrever-Info 'Tentando verificar/habilitar Hyper-V como alternativa de virtualizacao...'
      $CodHv = Executar-ComandoNativo -Comando 'dism.exe' -Argumentos @('/online', '/enable-feature', '/featurename:Microsoft-Hyper-V-All', '/all', '/norestart')
      if ($CodHv -eq 3010) {
        Escrever-Aviso 'Hyper-V habilitado; reinicie o computador para concluir.'
        $CodigoSaida = 3010
      } elseif ($CodHv -eq 0) {
        Escrever-Ok 'Hyper-V habilitado.'
      } else {
        Escrever-Aviso "Nao foi possivel habilitar Hyper-V automaticamente (codigo $CodHv)."
      }
    }
  } elseif (Testar-Wsl2Ativo) {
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

    if (-not $PrecisaReiniciar) {
      $CodDefault = Executar-ComandoNativo -Comando 'wsl.exe' -Argumentos @('--set-default-version', '2') -Silencioso
      if ($CodDefault -ne 0) {
        Escrever-Info 'Kernel do WSL2 ausente ou desatualizado. Baixando pacote oficial de atualizacao do kernel...'
        $UrlKernel = if ($InfoSO.Arquitetura -eq 'arm64') {
          'https://wslstorestorage.blob.core.windows.net/wslblob/wsl_update_arm64.msi'
        } else {
          'https://wslstorestorage.blob.core.windows.net/wslblob/wsl_update_x64.msi'
        }
        $MsiKernel = Join-Path $env:TEMP 'wsl_update_kernel.msi'
        try {
          Baixar-Arquivo -Url $UrlKernel -Destino $MsiKernel
          $CodKernel = Executar-ComandoNativo -Comando 'msiexec.exe' -Argumentos @('/i', $MsiKernel, '/qn', '/norestart')
          if ($CodKernel -eq 0 -or $CodKernel -eq 3010) {
            if ($CodKernel -eq 3010) { $PrecisaReiniciar = $true }
            $CodDefault2 = Executar-ComandoNativo -Comando 'wsl.exe' -Argumentos @('--set-default-version', '2') -Silencioso
            if ($CodDefault2 -ne 0) {
              $PrecisaReiniciar = $true
            }
          } else {
            Escrever-Aviso "Instalacao do kernel WSL2 retornou codigo $CodKernel."
            $PrecisaReiniciar = $true
          }
        } catch {
          Escrever-Aviso "Nao foi possivel instalar o pacote de kernel WSL2 automaticamente: $($_.Exception.Message)"
          $PrecisaReiniciar = $true
        } finally {
          if (Test-Path $MsiKernel) { Remove-Item $MsiKernel -Force -ErrorAction SilentlyContinue }
        }
      }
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
