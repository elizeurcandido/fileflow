# FIX-CORS-LOCALHOST-3002-DEV

- Data: 2026-02-18
- Issue: KI-011
- Status: resolvido

## Contexto
Havia erro em runtime: `Origin not allowed by CORS: http://localhost:3002` ao acessar a API local a partir do frontend em porta 3002.

## Reproducao
- Evidencia observada em logs anteriores: `Origin not allowed by CORS: http://localhost:3002`.
- No fonte atual, sem `CORS_ORIGINS`, o fallback adicionava apenas `http://localhost:3000` em desenvolvimento.

## Causa raiz
Configuracao de fallback de CORS em ambiente de desenvolvimento incompleta para o frontend rodando em `localhost:3002`.

## Mudanca aplicada (menor diff)
- Arquivo: `apps/api/src/main.ts`
- Funcao: `getAllowedCorsOrigins`
- Ajuste: em `NODE_ENV !== 'production'`, incluir defaults locais:
  - `http://localhost:3000`
  - `http://localhost:3002`

## Validacao
1. `npm run lint`
2. `set NODE_OPTIONS=--max-old-space-size=4096 && npm run test`
3. `npm run build`

