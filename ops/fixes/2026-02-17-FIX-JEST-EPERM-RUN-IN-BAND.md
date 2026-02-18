# FIX-JEST-EPERM-RUN-IN-BAND - Estabilizacao dos testes em ambiente com restricao de spawn

## Problema
`npm run test` falhava no monorepo com `Error: spawn EPERM`.

## Sintoma
O target `api#test` interrompia o pipeline Turbo ao iniciar workers do Jest:
- `Error: spawn EPERM`
- stack em `jest-worker`/`jest-haste-map`

## Causa raiz
No ambiente atual, a criacao de processos filhos paralelos do Jest estava bloqueada/intermitente, causando falha antes da execucao dos testes.

## Solucao
- Ajustar scripts de teste para execucao em processo unico:
  - `apps/api/package.json`: `jest --runInBand`
  - `apps/workers/package.json`: `jest --runInBand`

## Arquivos
- `apps/api/package.json`
- `apps/workers/package.json`
- `ops/known-issues.md`

## Teste
- `npm.cmd run lint` (ok)
- `npm.cmd run test` (ok apos ajuste)
- `npm.cmd run build` (ok)

## Riscos
- Tempo de execucao de testes pode aumentar por remover paralelismo.
- Nao corrige a restricao de spawn do ambiente; apenas torna o teste resiliente.

## Como reverter
Voltar os scripts `test` de `apps/api/package.json` e `apps/workers/package.json` para `jest`.
