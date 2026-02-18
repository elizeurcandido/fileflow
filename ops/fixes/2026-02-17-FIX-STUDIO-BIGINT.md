# FIX-STUDIO-BIGINT - Serializacao BigInt no retorno do Studio

## Problema
Fluxo do Studio retornava `Internal server error` apos upload/processamento.

## Sintoma
Log da API: `TypeError: Do not know how to serialize a BigInt`.

## Causa raiz
`apps/api/src/studio/studio.service.ts` retornava `file.size` com `BigInt` no JSON.

## Solucao
Converter `outputFile.size` para `Number` no retorno da resposta do Studio.

## Arquivos
- `apps/api/src/studio/studio.service.ts`
- `ops/known-issues.md`

## Teste
- Build da API: `npm.cmd run build -- --filter=api` (ok).
- API docs: `http://localhost:3001/api/docs` (200).
- Validacao funcional pendente: repetir upload/processamento em `http://localhost:3000/studio`.

## Riscos
- Outros endpoints podem ter campos `BigInt` sem conversao e gerar erro semelhante.

## Como reverter
Remover a conversao para `Number` no retorno de `processStudioActions` em `apps/api/src/studio/studio.service.ts`.

