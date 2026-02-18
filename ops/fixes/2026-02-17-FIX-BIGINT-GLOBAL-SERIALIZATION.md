# FIX-BIGINT-GLOBAL-SERIALIZATION - Conversao global de BigInt em respostas

## Status
Substituido em 2026-02-17 por conta de regressao com referencias circulares no interceptor.
Ver: `ops/reverts.md` (REV-001) e `ops/fixes/2026-02-17-FIX-INTERCEPTOR-STACK-OVERFLOW.md`.

## Problema
Mesmo apos correcoes pontuais, alguns fluxos ainda retornavam `Internal server error` por serializacao de `BigInt`.

## Sintoma
Log da API: `TypeError: Do not know how to serialize a BigInt`.

## Causa raiz
Existiam multiplos endpoints com objetos contendo `BigInt` retornados pelo Prisma, sem conversao consistente.

## Solucao
Adicionar normalizacao recursiva de `BigInt` no interceptor global de respostas, convertendo para:
- `number` quando <= `Number.MAX_SAFE_INTEGER`
- `string` quando acima do limite seguro

## Arquivos
- `apps/api/src/common/interceptors/transform-response.interceptor.ts`
- `ops/known-issues.md`

## Teste
- Build da API: `npm.cmd run build -- --filter=api` (ok).
- API docs: `http://localhost:3001/api/docs` (200).
- Validacao funcional pendente: repetir upload no Studio.

## Riscos
- Clientes que esperavam `BigInt` podem receber `string` para valores muito grandes.

## Como reverter
Remover a funcao `normalizeBigInt` e voltar o interceptor ao comportamento anterior.
