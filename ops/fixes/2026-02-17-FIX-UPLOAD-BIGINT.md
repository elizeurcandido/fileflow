# FIX-UPLOAD-BIGINT - Serializacao de BigInt no upload

## Problema
Upload no Studio retornava `Internal server error`.

## Sintoma
Backend registrava: `TypeError: Do not know how to serialize a BigInt`.

## Causa raiz
No retorno de `POST /files/upload`, o campo `size` vinha como `BigInt` do Prisma e era enviado direto no JSON.

## Solucao
Converter `uploadedFile.size` para `Number` no controller antes de responder.

## Arquivos
- `apps/api/src/files/files.controller.ts`
- `ops/known-issues.md`

## Teste
- Build da API: `npm.cmd run build -- --filter=api` (ok).
- API docs acessivel em `http://localhost:3001/api/docs` (200).
- Validacao funcional pendente: repetir upload em `http://localhost:3000/studio`.

## Riscos
- Se algum endpoint retornar outros campos `BigInt` sem conversao, o erro pode reaparecer em rotas diferentes.

## Como reverter
Voltar o campo `size` para `uploadedFile.size` sem conversao em `apps/api/src/files/files.controller.ts`.

