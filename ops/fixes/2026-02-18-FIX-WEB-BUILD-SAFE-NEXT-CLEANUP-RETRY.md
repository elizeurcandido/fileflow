# FIX-WEB-BUILD-SAFE-NEXT-CLEANUP-RETRY

- Data: 2026-02-18
- Issue: KI-013
- Status: resolvido

## Contexto
Build do web apresentava falhas intermitentes em Windows durante `next build`, com erros em `.next`:
- `ENOTEMPTY ... .next\\export`
- `ENOENT ... .next\\server\\...`

## Reproducao
- O erro aparecia de forma nao deterministica durante `npm run build` no pacote `web`.
- Logs mostravam condicao de corrida em limpeza/escrita de artefatos dentro de `.next`.

## Causa raiz provavel
Falhas transitorias de I/O no Windows durante `next build` (`ENOENT`/`ENOTEMPTY` em `.next`) exigiam mais de 3 tentativas em alguns ciclos.

## Mudanca aplicada (menor diff)
- Arquivo: `apps/web/scripts/build-safe.js`
- Ajustes:
  - limpeza de `.next` com retries (`maxRetries`/`retryDelay`);
  - ate 3 tentativas de limpeza local antes de cada build;
  - aumento de tentativas do build de `3` para `5`;
  - warning explicito quando `.next` persiste antes da tentativa.

## Validacao
1. `npm run lint`
2. `set NODE_OPTIONS=--max-old-space-size=4096 && npm run test`
3. `npm run build`
4. `npm run build --workspace=web` (repetir algumas vezes para smoke de estabilidade)
5. Execucao sequencial de `npm run build --workspace=web` 4x (todas passaram)
