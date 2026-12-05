# Fluxo Git e Entrega (`kkazuogit/agendamento_ti_escolas`)

1. **Validação local obrigatória:** executar `npm run lint`, `npm test` e `npm run build` antes de qualquer commit.
2. **Branch e Commit:** criar branch a partir da `main` (ex: `feat/sprint-1-setup`) e commitar em **Conventional Commits em PT-BR** (`feat: ...`, `fix: ...`, `docs: ...`).
3. **Pull Request e CI:** abrir PR via `gh pr create`, acompanhar checks com `gh pr checks --watch` e realizar merge na `main` (`gh pr merge --squash --delete-branch`).
4. **Release-Please e Deploy:** aguardar o PR automático de release gerado pelo `release-please`, esperar todos os checks passarem (`gh pr checks --watch`) e fazer merge para disparar o workflow de deploy de produção.
5. **Acompanhamento e Sincronização:** monitorar o workflow de release/deploy com `gh run watch --exit-status` até concluir com sucesso e sincronizar `main` e tags locais (`git checkout main && git pull --tags`).
