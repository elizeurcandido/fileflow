# FIX-UPLOAD-PLAN-FALLBACK-REGRESSION-TEST

- Data: 2026-02-18
- Issue: KI-010
- Status: resolvido

## Contexto
Logs historicos mostravam falha de upload com `Cannot read properties of undefined (reading 'plan')` no fluxo de upload.

## Reproducao
- Evidencia historica: stack trace em `apps/api/dist/.../files.service.js` apontando leitura de `plan`.
- Estado atual do fonte nao reproduz o erro: `uploadFile` usa fallback para `FREE` quando `subscription` esta ausente.

## Causa raiz provavel
Inconsistencia entre logs antigos/artefatos antigos e o comportamento esperado do fonte atual. Sem teste dedicado, havia risco de regressao silenciosa no fallback do plano.

## Mudanca aplicada (menor diff)
- Arquivo adicionado: `apps/api/src/files/files.service.spec.ts`
- Teste novo: garante que `uploadFile` sem `subscription` usa plano `FREE` (validador chamado com `'free'`) e segue criando registro.

## Validacao
1. `npm run test --workspace=api -- --runInBand`
2. `npm run lint`
3. `npm run test`
4. `npm run build`

