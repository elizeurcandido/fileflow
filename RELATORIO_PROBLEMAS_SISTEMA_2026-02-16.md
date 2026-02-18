# Relatório de Problemas do Sistema
Data da análise: 2026-02-16
Escopo: `apps/*`, `packages/*` + validação `build/lint/test`

## Status Atual
- `npm.cmd run build` na raiz: OK
- `npm.cmd run lint` na raiz: OK
- `npm.cmd run test` na raiz: OK

## Corrigido nesta fase

### 1) Módulos placeholder críticos na API (CORRIGIDO)
- `apps/api/src/jobs/jobs.controller.ts`
- `apps/api/src/jobs/jobs.service.ts`
- `apps/api/src/subscriptions/subscriptions.controller.ts`
- `apps/api/src/subscriptions/subscriptions.service.ts`
- `apps/api/src/subscriptions/subscriptions.module.ts`
- `apps/api/src/api-keys/api-keys.controller.ts`
- `apps/api/src/api-keys/api-keys.service.ts`
- `apps/api/src/api-keys/api-keys.module.ts`
- `apps/api/src/admin/admin.service.ts` (removido por estar morto/não utilizado)

O que mudou:
- `jobs`: agora possui endpoints reais (`GET /jobs`, `GET /jobs/:id`, `POST /jobs`) e enfileiramento no processamento.
- `subscriptions`: agora possui endpoints reais (`GET /subscriptions/current`, `GET /subscriptions/plans`) com dados de banco.
- `api-keys`: deixou de ser placeholder e passou a reutilizar o serviço robusto de `api-hub`.

### 2) Build resiliente já aplicado anteriormente (mantido)
- `packages/database/scripts/prisma-build-safe.js`
- `apps/web/scripts/build-safe.js`
- `apps/web/next.config.mjs`
- `apps/web/src/app/layout.tsx`

## Riscos restantes (não bloqueantes de pipeline)

### MÉDIO - Recursos de workers ainda não implementados
- `apps/workers/src/processors/pdf.processor.ts:386`
- `apps/workers/src/processors/pdf.processor.ts:437`
- `apps/workers/src/processors/conversion.processor.ts:205`

### MÉDIO - Refresh token no frontend não implementado
- `apps/web/src/lib/api.ts:26`

### MÉDIO - Cobertura de testes crítica baixa
- `apps/api/src/auth/auth.service.spec.ts`
- `apps/workers/src/processors/pdf.processor.spec.ts`

### BAIXO - Depreciação AWS SDK v2
- Aviso aparece durante testes de workers.

## Comandos executados
- `npm.cmd run build --workspace=api`
- `npm.cmd run lint --workspace=api`
- `npm.cmd run test --workspace=api -- --runInBand`
- `npm.cmd run build`
- `npm.cmd run lint`
- `npm.cmd run test`
