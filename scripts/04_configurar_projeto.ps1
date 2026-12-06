param([switch]$SemPausa)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

. (Join-Path $PSScriptRoot 'windows_comum.ps1')
Inicializar-Log -NomeBase '04_configurar_projeto' | Out-Null

$UrlRepositorio = 'https://github.com/kkazuogit/agendamento_ti_escolas.git'
$PastaPadrao = Join-Path $env:USERPROFILE 'agendamento_ti_escolas'
$CodigoSaida = 0

try {
  Escrever-Titulo '04. Configurando Repositorio, .env e Dependencias'

  Atualizar-PathSessao
  if (-not (Comando-Existe 'npm')) {
    throw 'Comando npm nao encontrado. Execute a etapa 03 ou reabra o terminal apos instalar o Node.js.'
  }

  $DiretorioRepo = Resolver-CaminhoRepositorio
  if (-not $DiretorioRepo) {
    if (-not (Comando-Existe 'git')) {
      throw 'Comando git nao encontrado para clonar o repositorio. Execute a etapa 03.'
    }
    Escrever-Info "Clonando repositorio para: $PastaPadrao"
    $CodClone = Executar-ComandoNativo -Comando 'git' -Argumentos @('clone', $UrlRepositorio, $PastaPadrao)
    if ($CodClone -ne 0) {
      throw "Falha ao clonar repositorio (codigo git: $CodClone)."
    }
    $DiretorioRepo = $PastaPadrao
  } else {
    Escrever-Ok "Usando repositorio em: $DiretorioRepo"
  }

  Set-Location $DiretorioRepo

  if (-not (Test-Path '.env') -and (Test-Path '.env.example')) {
    Copy-Item '.env.example' '.env'
    Escrever-Ok 'Arquivo .env criado a partir de .env.example.'
  } elseif (Test-Path '.env') {
    Escrever-Ok 'Arquivo .env ja existente.'
  } else {
    Escrever-Aviso 'Nenhum .env ou .env.example encontrado.'
  }

  Escrever-Info 'Instalando dependencias com npm ci...'
  $CodNpm = Executar-ComandoNativo -Comando 'npm' -Argumentos @('ci')
  if ($CodNpm -ne 0) {
    throw "Falha ao executar npm ci (codigo $CodNpm). Feche editores/terminais usando node_modules e tente novamente."
  }

  Escrever-Ok 'Dependencias instaladas com sucesso.'
} catch {
  Escrever-Erro "Falha na etapa 04 (Configurar Projeto): $($_.Exception.Message)"
  $CodigoSaida = 1
} finally {
  Finalizar-Log
  Pausar-Tela -SemPausa:$SemPausa
}

exit $CodigoSaida
