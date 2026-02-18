# FIX-INTERCEPTOR-STACK-OVERFLOW - Remocao de recursao insegura no interceptor

## Problema
API falhando com `RangeError: Maximum call stack size exceeded`.

## Sintoma
Stack trace recorrente em:
`apps/api/src/common/interceptors/transform-response.interceptor.ts`
na funcao `normalizeBigInt`.

## Causa raiz
A normalizacao recursiva de payload tentava percorrer objetos com referencias circulares (comuns em objetos do ecossistema Nest/Prisma), entrando em loop infinito.

## Reproducao antes da correcao
Comando usado:
`node -e "function normalizeBigInt(value){if(typeof value==='bigint'){return value<=BigInt(Number.MAX_SAFE_INTEGER)?Number(value):value.toString();}if(Array.isArray(value)){return value.map(normalizeBigInt);}if(value&&typeof value==='object'){const entries=Object.entries(value);const normalizedEntries=entries.map(([k,v])=>[k,normalizeBigInt(v)]);return Object.fromEntries(normalizedEntries);}return value;} const a={x:1n}; a.self=a; normalizeBigInt(a);"`

Resultado:
`RangeError: Maximum call stack size exceeded`.

## Solucao
Remover a chamada da normalizacao recursiva no interceptor e manter apenas o fluxo de resposta ja existente.
Serializacao de `BigInt` permanece coberta pelo patch global seguro em `apps/api/src/main.ts` (`BigInt.prototype.toJSON`), implementado no FIX 5.

## Arquivos
- `apps/api/src/common/interceptors/transform-response.interceptor.ts`
- `ops/reverts.md`
- `ops/known-issues.md`

## Validacao
- `npm.cmd run lint` (ok)
- `npm.cmd run test` (ok; primeira tentativa no sandbox falhou com `spawn EPERM`, rerun escalado passou)
- `npm.cmd run build` (ok)

## Riscos
- Nenhum risco adicional de contrato introduzido por esta mudanca; remove apenas a varredura recursiva insegura.

## Como validar manualmente
1. Reiniciar API (`npm.cmd run dev:api`).
2. Repetir fluxo que disparava o erro e monitorar log.
3. Confirmar ausencia de `Maximum call stack size exceeded`.
