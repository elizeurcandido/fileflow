# FIX-BIGINT-TOJSON-BOOTSTRAP - Fallback global de serializacao BigInt

## Problema
Mesmo com sanitizacao no interceptor, ainda ocorriam erros `Do not know how to serialize a BigInt`.

## Sintoma
`Internal server error` em upload/fluxos protegidos por JWT, com stack de `JSON.stringify` no Express.

## Causa raiz
Algumas respostas/fluxos passavam fora da sanitizacao do interceptor, mantendo `BigInt` no payload final.

## Solucao
Adicionar fallback global no bootstrap da API:
- `BigInt.prototype.toJSON`
- Conversao para `number` (quando seguro) ou `string` (quando acima do limite seguro)

## Arquivos
- `apps/api/src/main.ts`
- `ops/known-issues.md`

## Teste
- Build da API: `npm.cmd run build -- --filter=api` (ok).
- API docs: `http://localhost:3001/api/docs` (200).
- Validacao funcional pendente: repetir upload no Studio.

## Riscos
- Mudanca global de serializacao pode alterar formato de resposta de campos muito grandes (`string`).

## Como reverter
Remover `enableBigIntJsonSerialization()` e sua chamada no bootstrap em `apps/api/src/main.ts`.

