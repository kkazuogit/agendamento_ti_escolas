# Arquitetura, Banco de Dados e Segurança

## 1. Esquema SQL (Supabase / PostgreSQL)
- **`perfis`**: `id` (uuid PK, ref `auth.users`), `nome` (text), `email` (text unique), `perfil` (`'admin' | 'usuario'`, default `'usuario'`), `criado_em`.
- **`ativos`**: `id` (uuid PK), `nome` (text), `codigo_patrimonio` (text unique), `categoria` (text), `status` (`'disponivel' | 'manutencao' | 'inativo'`), `observacoes` (text), `excluido_em` (timestamptz null), `criado_em`.
- **`agendamentos`**: `id` (uuid PK), `ativo_id` (uuid FK `ativos`), `usuario_id` (uuid FK `perfis`), `data_inicio` (timestamptz), `data_fim` (timestamptz), `local_uso` (text), `finalidade` (text), `status` (`'ativo' | 'cancelado'`), `excluido_em` (timestamptz null), `criado_em`.

## 2. Políticas RLS (Row Level Security)
- RLS habilitado em todas as tabelas (`perfis`, `ativos`, `agendamentos`).
- `perfis`: usuário lê/atualiza próprio perfil; `admin` lê todos.
- `ativos`: todos autenticados leem ativos não excluídos (`excluido_em IS NULL`); apenas `admin` insere, atualiza ou faz soft-delete.
- `agendamentos`: todos autenticados leem agendamentos ativos (para grade/relatórios); usuário cria apenas com `usuario_id = auth.uid()` e só cancela/restaura os próprios; `admin` gerencia todos.

## 3. Trava de Conflito no Banco (Double Booking)
- Constraint/Trigger ou RPC transacional `criar_agendamento` + índice/trigger `BEFORE INSERT OR UPDATE` em `agendamentos`:
  - Verifica `status = 'disponivel'` e `excluido_em IS NULL` no ativo.
  - Valida `data_fim > data_inicio`.
  - Bloqueia se existir agendamento ativo (`status = 'ativo' AND excluido_em IS NULL`) para o mesmo `ativo_id` com interseção `(data_inicio, data_fim)`.

## 4. Checklist OWASP / MITRE & A11y
- **Zod:** validação estrita de formulários e payloads (sanitização contra XSS e tipos inválidos).
- **Segredos:** zero chaves hardcoded; usar `.env` local baseado em `.env.example`.
- **A11y:** contraste WCAG AA, `aria-label`, foco visível, controles `A-`/`A`/`A+`, tema claro/escuro e alto contraste persistidos em `localStorage`.

## 5. Setup Local via Supabase CLI (macOS OrbStack / Windows Docker)
1. Copiar `.env.example` para `.env`.
2. Iniciar Docker (OrbStack ou Docker Desktop) e executar `npx supabase start`.
3. Aplicar migrations e seed: `npm run reset` (`npx supabase db reset`).
4. Iniciar front-end: `npm run dev`.
5. Para testes E2E (macOS e Windows): instalar o navegador na primeira vez (`npx playwright install chromium`), gerar o build (`npm run build`, pois o `webServer` sobe `vite preview` em `127.0.0.1:4173` a partir de `dist/`) e executar `npm run test:e2e`.

## 6. Pirâmide de Testes (Didática)
- **Unitários (`tests/unitarios/` — `npm run test:unitario`):** funções puras (schemas Zod, regras de sobreposição de horário, formatação CSV). Executados no CI (`npm test`).
- **Integração (`tests/integracao/` — `npm run test:integracao`):** integração de componentes (Testing Library) e testes reais contra o Supabase local (RLS e trava de conflito); não quebram o CI se o Supabase estiver offline.
- **E2E (`tests/e2e/` — `npm run test:e2e`):** Playwright (Chromium, `workers: 1`, `locale: 'pt-BR'`) nos 4 fluxos críticos de ponta a ponta via `data-testid` em `snake_case`; exige `npm run build` prévio e Supabase local ativo (`playwright.config.ts` e `tests/e2e/` são validados pelo `npm run lint`, não pelo `tsc -b`).
