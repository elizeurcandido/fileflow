# FIX - Swagger publico em producao

- Data: 2026-02-18
- ID: FIX-SWAGGER-PRODUCTION-EXPOSURE
- Severidade: alta

## Contexto

O Swagger estava sempre ativo via `SwaggerModule.setup('api/docs', ...)` no bootstrap da API, inclusive em producao.

## Mudanca aplicada

- Arquivo: `apps/api/src/main.ts`
- Alteracao:
  - introduzido `isProduction` com base em `NODE_ENV`.
  - configuracao e setup do Swagger condicionados a `!isProduction`.
  - log da URL de documentacao condicionado a `!isProduction`.

## Resultado

- Em producao (`NODE_ENV=production`), a rota `/api/docs` nao e registrada.
- Em ambientes nao-producao, Swagger continua disponivel para desenvolvimento e homologacao.

## Validacao

- `npm.cmd run lint --workspace=api` passou.
- `npm.cmd run test --workspace=api` passou.
- `npm.cmd run build --workspace=api` passou.
