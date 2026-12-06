# PRD — Sistema de Agendamento de TI Escolar

## 1. Objetivo e Perfis de Acesso
Aplicação web para gerenciamento e agendamento de equipamentos de TI em instituições escolares, compatível com macOS (OrbStack) e Windows (Docker Desktop + PowerShell) para testes E2E com Playwright.
- **`admin`**: acesso total (autenticação, dashboard, CRUD de ativos, agendamentos próprios/terceiros e relatórios).
- **`usuario`**: acesso a autenticação, dashboard, visualização de ativos disponíveis, criação/cancelamento dos próprios agendamentos e relatórios.

## 2. Escopo Funcional (3 Módulos + Auth + Dashboard)
### Autenticação e Tela Inicial (Dashboard)
- Login, cadastro de conta, recuperação de senha e logout.
- Dashboard com acesso direto aos 3 módulos e resumo dos agendamentos do dia atual.

### Módulo 1 — Cadastro de Ativos (Restrito a `admin`)
- Campos: `nome`, `codigo_patrimonio` (único), `categoria`, `status` (`disponivel`, `manutencao`, `inativo`), `observacoes`.
- Operações: listar, filtrar, criar, editar e excluir (soft-delete com modal de confirmação + toast "Desfazer" de 5s).

### Módulo 2 — Agendamento (`admin` e `usuario`)
- Campos: seleção de ativo com `status = 'disponivel'`, `data_inicio`, `data_fim`, `local_uso` e `finalidade`.
- **Regra crítica (Double Booking):** impedir sobreposição de horários para o mesmo ativo no banco de dados (`data_inicio < existente.data_fim AND data_fim > existente.data_inicio` em agendamentos ativos).
- Validações: `data_fim > data_inicio`; não permitir agendar ativo em `manutencao` ou `inativo`.
- Cancelamento: modal de confirmação + soft-delete com toast "Desfazer" por 5s (usuário cancela apenas os próprios; `admin` pode cancelar qualquer um).

### Módulo 3 — Relatórios (`admin` e `usuario`)
- Filtros obrigatórios: **Diário**, **Semanal** e **Mensal**.
- Indicadores: equipamentos mais usados, agendamentos por usuário e cancelamentos.
- Exportação em **CSV** respeitando o filtro ativo.

## 3. Requisitos Transversais
- **Usabilidade:** feedbacks visuais (loading/erro/sucesso) e ícones de dica ("i") com tooltip nos campos e regras críticas.
- **Acessibilidade (A11y):** barra discreta no topo (`A-`, `A`, `A+`, tema claro/escuro e alto contraste), navegação por teclado e `aria-label`.
- **E2E (Playwright):** todos os elementos interativos com `data-testid` estável em `snake_case`; `supabase/seed.sql` determinístico (`admin@escola.local`, `professor@escola.local`, 3 ativos).
