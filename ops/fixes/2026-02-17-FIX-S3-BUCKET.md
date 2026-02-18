# FIX-S3-BUCKET - Auto criacao/validacao de bucket no upload

## Problema
Upload falhava com erro "The specified bucket does not exist".

## Sintoma
Requisicoes de upload retornavam erro de S3/MinIO quando o bucket configurado em `S3_BUCKET` nao existia.

## Causa raiz
O servico `S3Service` tinha `ensureBucketExists()`, mas nao executava essa verificacao no ciclo de vida da API nem fazia retry defensivo no `putObject`.

## Solucao
- Executar `ensureBucketExists()` na inicializacao do modulo (`onModuleInit`).
- Garantir sincronizacao com `bucketReadyPromise`.
- Em `uploadFile`, detectar `NoSuchBucket`/404, recriar o bucket e tentar o upload uma unica vez.
- Criar o bucket atual (`fileflow-files`) no MinIO para destravar o ambiente.

## Arquivos
- `apps/api/src/common/services/s3.service.ts`
- `ops/known-issues.md`

## Teste
- Build da API: `npm.cmd run build -- --filter=api` (ok).
- Provisionamento imediato: bucket `fileflow-files` criado no MinIO.
- Validacao funcional pendente: repetir upload via UI/API autenticada.

## Riscos
- Se as credenciais S3 estiverem invalidas, a criacao/uso do bucket continuara falhando.
- Se o endpoint S3 estiver indisponivel, upload continua indisponivel.

## Como reverter
Remover a logica de `OnModuleInit` + retry em `apps/api/src/common/services/s3.service.ts` e voltar ao fluxo anterior de upload direto.

