# AGENTS.md — Regras de Execução e Padrões

## 1. Economia de Tokens e Contexto (Crítico)
- NUNCA leia `package-lock.json`, `node_modules/`, `dist/`, `.supabase/` ou logs completos de CI (em falhas, leia apenas as linhas de erro).
- NUNCA reescreva arquivos inteiros para alterações pontuais; aplique apenas diffs cirúrgicos.
- NUNCA releia arquivos de `/docs` se as regras já estiverem aplicadas na tarefa atual.
- **Uso restrito do Chrome:** NÃO abra o navegador durante codificação de lógica ou correção de erros TS/Vitest. Use apenas como checkpoint visual ao final de cada Sprint (layout, tooltips "i", barra A11y e erros no console) em no máximo 2 interações.
- **Respostas telegráficas:** liste apenas arquivos criados/alterados, status dos checks e próximo passo.

## 2. Padrões de Código, Portabilidade e TestSprite
- **Idioma:** 100% PT-BR (interface, variáveis, funções, tabelas, rotas, commits e PRs).
- **Nomenclatura:** `snake_case` obrigatório para banco, variáveis, funções, payloads e `data-testid`. Use PascalCase apenas onde React/TS exigir (componentes e tipos).
- **Clean Code:** funções curtas com responsabilidade única, sem código morto e sem comentários de metodologia ágil no código.
- **Portabilidade macOS → Windows:** proibido usar comandos Unix (`rm -rf`, `cp`, `export`) nos scripts do `package.json`; use apenas comandos cross-platform (Node/Vite/`npx`). Quebra de linha `LF` obrigatória via `.gitattributes`.
- **Banco local e TestSprite:** manter `npm run reset` (cross-platform) para resetar o banco local e recarregar `supabase/seed.sql` determinístico (`admin@escola.local`, `professor@escola.local`, 3 ativos iniciais).
- **Seletores E2E:** todos os elementos interativos (inputs, botões, modais, toast "Desfazer", barra A11y) DEVEM ter `data-testid` estável em `snake_case`.
- **Pirâmide de Testes:** `tests/unitarios/` (`npm run test:unitario`, roda no CI via `npm test`); `tests/integracao/` (`npm run test:integracao`, Testing Library + Supabase local, sem quebrar CI se offline); E2E (TestSprite) em 3–4 fluxos críticos.

## 3. Índice de Documentação (`/docs`)
> Leia cada arquivo de `/docs` apenas quando a etapa exigir.

- `docs/prd.md` — Escopo dos 3 módulos, perfis de acesso e regras de negócio.
- `docs/arquitetura_seguranca.md` — Esquema SQL, políticas RLS, trava de conflito, OWASP, A11y e setup Supabase CLI.
- `docs/fluxo_git.md` — Rotina de entrega via `gh` CLI, PRs, `release-please` e deploy.
- `docs/estado.md` — Backlog ágil em 4 Sprints e acompanhamento de progresso.
