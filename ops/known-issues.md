# Known Issues

Registro central de problemas conhecidos para evitar retrabalho e regressões.

| id | descrição | status | impacto | links |
|---|---|---|---|---|
| KI-000 | Exemplo: preencher com issue real | aberto | médio | fix: `ops/fixes/` |
| KI-001 | Upload falha com "The specified bucket does not exist" quando bucket S3/MinIO não foi provisionado | mitigado | alto | fix: `ops/fixes/2026-02-17-FIX-S3-BUCKET.md` |
| KI-002 | Upload falha com "Internal server error" por serialização de `BigInt` na resposta (`size`) | resolvido | alto | fix: `ops/fixes/2026-02-17-FIX-UPLOAD-BIGINT.md` |
| KI-003 | Processamento no Studio falha com "Internal server error" por `BigInt` em `studio.service` | resolvido | alto | fix: `ops/fixes/2026-02-17-FIX-STUDIO-BIGINT.md` |
| KI-004 | Reincidencia de erro `BigInt` em respostas JSON de rotas diversas da API | substituido | alto | fix: `ops/fixes/2026-02-17-FIX-BIGINT-GLOBAL-SERIALIZATION.md`, revert: `ops/reverts.md` |
| KI-005 | Reincidencia residual de `BigInt` em serializacao JSON fora do interceptor global | resolvido | alto | fix: `ops/fixes/2026-02-17-FIX-BIGINT-TOJSON-BOOTSTRAP.md` |
| KI-006 | `npm run test` falha com `Error: spawn EPERM` ao iniciar workers do Jest em paralelo no ambiente local | resolvido | medio | fix: `ops/fixes/2026-02-17-FIX-JEST-EPERM-RUN-IN-BAND.md` |
| KI-007 | Inicializacao do scanner anti-malware falha com `clamscan_1.default is not a constructor`, desativando varredura | aberto | alto | log: `api_smoke_err.log` |
| KI-008 | API falha com `Maximum call stack size exceeded` por recursao no interceptor global ao percorrer objetos com referencia circular | resolvido | alto | fix: `ops/fixes/2026-02-17-FIX-INTERCEPTOR-STACK-OVERFLOW.md`, revert: `ops/reverts.md` |
| KI-009 | Sistemas de conversao/documentos, notificacoes e e-mail estavam em placeholder/stub | resolvido | alto | fix: `ops/fixes/2026-02-17-FIX-REMOVE-PLACEHOLDERS-DOCS-EMAIL.md` |
