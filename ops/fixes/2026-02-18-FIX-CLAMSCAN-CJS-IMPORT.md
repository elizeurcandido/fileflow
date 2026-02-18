# FIX-CLAMSCAN-CJS-IMPORT

- Data: 2026-02-18
- Issue: KI-007
- Status: resolvido

## Contexto
Ao inicializar o scanner anti-malware, a API registrava `clamscan_1.default is not a constructor` e desativava a varredura.

## Reproducao
Comando executado antes do patch:

```bash
node -e "const clamscan_1=require('clamscan'); new clamscan_1.default()"
```

Resultado: erro `clamscan_1.default is not a constructor`.

## Causa raiz
`clamscan` exporta uma funcao/classe CommonJS. Com `import NodeClam from 'clamscan'` em TypeScript (sem `esModuleInterop`), o compilado acessa `clamscan_1.default`, que fica `undefined` em runtime.

## Mudanca aplicada (menor diff)
- Arquivo: `apps/api/src/security/malware-scanner.service.ts`
- Alteracao: `import NodeClam from 'clamscan';` -> `import NodeClam = require('clamscan');`

Isso forca importacao CommonJS compativel com o runtime atual, sem alterar comportamento funcional adicional.

## Validacao
1. Repro do erro anterior continua falhando como esperado no padrao antigo (`clamscan_1.default`).
2. Instanciacao no padrao corrigido passa:

```bash
node -e "const NodeClam=require('clamscan'); new NodeClam(); console.log('ok')"
```

3. Rodar checks do projeto: lint, test e build.

