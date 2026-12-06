# Agendamento de TI — Escolas

Sistema web para controle de ativos de TI, agendamento sem conflito de horário (*double booking*) e relatórios de utilização para ambientes escolares, construído com React, TypeScript, Vite, Tailwind CSS e Supabase.

## Pré-requisitos

- **Node.js 22 LTS** (versão fixada em [.nvmrc](.nvmrc) e `engines` do `package.json`)
- **Docker Desktop** (com **WSL2** habilitado no Windows 11 Pro)
- **Git**

## Instalação Rápida no Windows 11 Pro (Duplo Clique)

1. Dê duplo clique em **`instalar_windows.cmd`** na raiz do projeto (ou baixe-o avulso junto ao repositório).
2. Aceite a solicitação de **Administrador (UAC)**.
3. O instalador (`scripts/instalar_windows.ps1`) é idempotente e executa automaticamente:
   - Habilitação de **WSL2** e instalação de **Git**, **Node.js 22 LTS** e **Docker Desktop** via `winget` (se ausentes).
   - Pausa segura caso o Windows precise ser reiniciado após habilitar WSL2/Docker; após reiniciar, execute `instalar_windows.cmd` novamente.
   - Clone automático do repositório em `%USERPROFILE%\agendamento_ti_escolas` caso o script seja executado fora da pasta do projeto.
   - Criação do `.env` a partir de `.env.example`, `npm ci`, espera pelo Docker daemon, `npx supabase start`, `npm run reset` e abertura de `http://localhost:5173`.

## Onboarding Manual (macOS e Windows 11 Pro)

```bash
# 1. Instalar dependências (use Node 22)
npm ci

# 2. Copiar variáveis de ambiente locais
# macOS / Linux:
cp .env.example .env
# Windows (PowerShell):
# Copy-Item .env.example .env

# 3. Iniciar o Supabase local (requer Docker Desktop em execução)
npx supabase start

# 4. Resetar banco e aplicar seed determinístico
npm run reset

# 5. Iniciar servidor de desenvolvimento
npm run dev
```

## Credenciais de Desenvolvimento (`supabase/seed.sql`)

| Perfil | E-mail | Senha | Permissões |
| --- | --- | --- | --- |
| Administrador | `admin@escola.local` | `Admin@123` | Gestão completa de ativos, agendamentos e relatórios |
| Professor (Usuário) | `professor@escola.local` | `Prof@123` | Agendamento de ativos disponíveis e relatórios |

O seed também cria 3 ativos iniciais (`PAT-TI-001`, `PAT-TI-002`, `PAT-TI-003`).

## Comandos Principais

- `npm run dev` — Inicia o frontend em `http://localhost:5173`.
- `npm run build` — Compila TypeScript e gera bundle de produção.
- `npm run lint` — Executa ESLint.
- `npm run format` / `npm run format:check` — Formata ou verifica formatação com Prettier.
- `npm test` — Executa testes unitários com Vitest (`tests/unitarios/`).
- `npm run test:integracao` — Executa testes de integração contra o Supabase local (falha se offline, salvo `PERMITIR_SKIP_INTEGRACAO=true`).
- `npm run test:e2e` — Executa testes E2E com Playwright.
- `npm run reset` — Reseta o banco local e reaplica migrations e `supabase/seed.sql`.
- `npm run db:types` — Gera `src/types/supabase.ts` em UTF-8/LF a partir do banco local.

## Convenção de Nomenclatura e Hooks Locais

- **Idioma e `snake_case`**: Conforme `AGENTS.md`, todo o código de domínio, banco de dados, variáveis, funções, payloads e `data-testid` segue **100% PT-BR em `snake_case`** (mantendo `PascalCase` apenas para componentes React e tipos TypeScript).
- **Pré-commit (`husky` + `lint-staged`)**: O hook `.husky/pre-commit` executa automaticamente `eslint --fix` e `prettier --write` nos arquivos modificados antes de cada commit.
