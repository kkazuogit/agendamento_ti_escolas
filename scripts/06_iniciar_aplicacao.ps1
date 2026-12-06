param([switch]$SemPausa)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

. (Join-Path $PSScriptRoot 'windows_comum.ps1')
Inicializar-Log -NomeBase '06_iniciar_aplicacao' | Out-Null

$UrlLocal = 'http://localhost:5173'
$CodigoSaida = 0

try {
  Escrever-Titulo '06. Iniciando Aplicacao Web'

  Atualizar-PathSessao
  $DiretorioRepo = Resolver-CaminhoRepositorio
  if (-not $DiretorioRepo) {
    throw 'Repositorio nao localizado. Execute a etapa 04 primeiro.'
  }
  Set-Location $DiretorioRepo

  if (-not (Test-Path 'node_modules')) {
    throw 'Pasta node_modules ausente. Execute a etapa 04 primeiro.'
  }

  Escrever-Ok "Abrindo $UrlLocal no navegador padrao..."
  Start-Process $UrlLocal

  Escrever-Info 'Iniciando servidor de desenvolvimento (Ctrl+C para encerrar)...'
  $CodDev = Executar-ComandoNativo -Comando 'npm' -Argumentos @('run', 'dev')
  if ($CodDev -ne 0) {
    throw "O servidor Vite encerrou com erro (codigo $CodDev)."
  }
} catch {
  Escrever-Erro "Falha na etapa 06 (Aplicacao): $($_.Exception.Message)"
  $CodigoSaida = 1
} finally {
  Finalizar-Log
  Pausar-Tela -SemPausa:$SemPausa
}

exit $CodigoSaida
