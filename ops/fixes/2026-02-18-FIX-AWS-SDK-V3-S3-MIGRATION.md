# FIX-AWS-SDK-V3-S3-MIGRATION

- Data: 2026-02-18
- Issue: KI-012
- Status: resolvido

## Contexto
Os checks exibiam aviso recorrente de fim de suporte do `aws-sdk` v2:
`The AWS SDK for JavaScript (v2) has reached end-of-support.`

## Reproducao
- Evidencia anterior nos logs de `npm run test` (API e workers) com mensagem de EOL do SDK v2.

## Causa raiz
Os servicos de S3 em `apps/api` e `apps/workers` usavam `aws-sdk` v2.

## Mudanca aplicada (menor diff funcional)
- `apps/api/src/common/services/s3.service.ts`
  - Migrado para `@aws-sdk/client-s3` + `@aws-sdk/s3-request-presigner`.
  - Mantido comportamento de bucket, upload, download, delete e signed URL.
- `apps/workers/src/services/s3.service.ts`
  - Migrado para `@aws-sdk/client-s3` + `@aws-sdk/s3-request-presigner`.
- `package.json`
  - Adicionado `@aws-sdk/client-s3` como dependencia direta.
- `package-lock.json`
  - Atualizado por `npm install`.

## Validacao
1. `npm run lint`
2. `set NODE_OPTIONS=--max-old-space-size=4096 && npm run test`
3. `npm run build`

