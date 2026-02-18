# FIX - Build seguro para API/Workers no Windows

- Data: 2026-02-18
- ID: FIX-NEST-BUILD-SAFE-DIST-CLEANUP-RETRY
- Severidade: medio

## Contexto

Builds de `api` e `workers` apresentavam falhas intermitentes de filesystem no Windows/OneDrive, como `ENOTEMPTY` ao limpar `dist` durante `nest build`.

## Mudanca aplicada

- Arquivos:
  - `apps/api/scripts/build-safe.js`
  - `apps/workers/scripts/build-safe.js`
  - `apps/api/package.json`
  - `apps/workers/package.json`
- Alteracao:
  - introduzido wrapper de build com limpeza best-effort de `dist` e retry (ate 5 tentativas).
  - scripts `build` de `api` e `workers` passam a usar `node ./scripts/build-safe.js`.

## Resultado

- Reducao de falhas intermitentes de build por lock/concorrencia em `dist`.
- `lint`, `test` e `build` da raiz executam com sucesso no estado atual.
