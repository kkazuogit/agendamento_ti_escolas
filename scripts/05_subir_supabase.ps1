param([switch]$SemPausa)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

. (Join-Path $PSScriptRoot 'windows_comum.ps1')
Inicializar-Log -NomeBase '05_subir_supabase' | Out-Null

$CodigoSaida = 0

try {
  Escrever-Titulo '05. Iniciando Docker, Supabase Local e Seed'

  Atualizar-PathSessao
  $DiretorioRepo = Resolver-CaminhoRepositorio
  if (-not $DiretorioRepo) {
    throw 'Repositorio nao localizado. Execute a etapa 04 primeiro.'
  }
  Set-Location $DiretorioRepo

  $DockerExe = Join-Path $env:ProgramFiles 'Docker\Docker\Docker Desktop.exe'
  $CodDocker = Executar-ComandoNativo -Comando 'docker' -Argumentos @('info') -Silencioso

  if ($CodDocker -ne 0) {
    if (Test-Path $DockerExe) {
      Escrever-Info 'Iniciando Docker Desktop...'
      Start-Process -FilePath $DockerExe
    } else {
      throw 'Docker Desktop nao encontrado. Execute a etapa 03 primeiro.'
    }

    $Tentativas = 0
    $MaximoTentativas = 36
    $Pronto = $false
    while ($Tentativas -lt $MaximoTentativas) {
      Start-Sleep -Seconds 5
      $Tentativas++
      if ((Executar-ComandoNativo -Comando 'docker' -Argumentos @('info') -Silencioso) -eq 0) {
        $Pronto = $true
        break
      }
      Escrever-Info "Aguardando Docker Desktop responder ($Tentativas/$MaximoTentativas)..."
    }

    if (-not $Pronto) {
      throw 'O Docker Desktop nao respondeu a tempo. Abra o Docker Desktop manualmente, conclua o assistente inicial e tente novamente.'
    }
  }

  Escrever-Ok 'Docker daemon pronto.'

  Escrever-Info 'Subindo Supabase local (npx supabase start)...'
  $CodStart = Executar-ComandoNativo -Comando 'npx' -Argumentos @('supabase', 'start')
  if ($CodStart -ne 0) {
    throw "Falha ao iniciar Supabase local (codigo $CodStart)."
  }
  Escrever-Ok 'Supabase local ativo.'

  Escrever-Info 'Aplicando migracoes e seed (npm run reset)...'
  $CodReset = Executar-ComandoNativo -Comando 'npm' -Argumentos @('run', 'reset')
  if ($CodReset -ne 0) {
    throw "Falha ao executar npm run reset (codigo $CodReset)."
  }
  Escrever-Ok 'Banco local resetado e populado com sucesso.'
} catch {
  Escrever-Erro "Falha na etapa 05 (Supabase): $($_.Exception.Message)"
  $CodigoSaida = 1
} finally {
  Finalizar-Log
  Pausar-Tela -SemPausa:$SemPausa
}

exit $CodigoSaida
