# AGENTS

Regras obrigatorias para qualquer agente (incluindo Codex) ao trabalhar neste repositorio.

## Regras obrigatorias

1. Antes de mudar qualquer codigo, ler:
   - `ops/known-issues.md`
   - `ops/decisions.md`
   - `ops/reverts.md`
2. Se tocar em arquivo ja mexido recentemente, executar:
   - `git log -- <arquivo> -n 10`
   - `git blame <arquivo>`
3. Fazer o menor diff possivel.
4. Manter 1 intencao por commit.
5. Rodar checks disponiveis no projeto antes de concluir:
   - lint
   - test
   - build
6. Se desfizer uma correcao:
   - registrar em `ops/reverts.md`
   - atualizar o fix original em `ops/fixes/`

