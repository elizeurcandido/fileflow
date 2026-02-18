# FIX-S3-CHECK-SCRIPT

- Data: 2026-02-18
- Issue: KI-001
- Status: mitigacao

## Contexto
O KI-001 depende de validacao operacional de endpoint/bucket S3 para fechar definitivamente.

## Causa raiz provavel
Falhas de upload por "bucket inexistente" e/ou endpoint indisponivel podem reaparecer se o ambiente nao estiver provisionado, mesmo com o retry no `S3Service`.

## Mudanca aplicada (menor diff)
- Arquivos:
  - `scripts/check-s3.js`
  - `package.json`
- Ajustes:
  - novo comando `npm run ops:check-s3` para validar endpoint, credenciais e existencia de bucket;
  - novo comando `npm run ops:check-s3:create` para criar bucket ausente sob demanda.
  - diagnostico mais claro para falhas de conexao (`ECONNREFUSED`) com dica objetiva sobre Docker/MinIO.

## Validacao
1. `npm run ops:check-s3`:
   - retorna `OK` quando bucket existe e endpoint responde;
   - retorna erro claro quando endpoint esta fora (`ECONNREFUSED`) ou env esta incompleta.
2. `npm run lint`
3. `set NODE_OPTIONS=--max-old-space-size=4096 && npm run test`
4. `npm run build`
