# Known Issues

Registro central de problemas conhecidos para evitar retrabalho e regressoes.

| id | descricao | status | impacto | links |
|---|---|---|---|---|
| KI-001 | Upload falha com "The specified bucket does not exist" quando bucket S3/MinIO nao foi provisionado | resolvido | alto | fix: `ops/fixes/2026-02-17-FIX-S3-BUCKET.md`, fix: `ops/fixes/2026-02-18-FIX-S3-CHECK-SCRIPT.md`, fix: `ops/fixes/2026-02-18-FIX-KI001-END-TO-END-UPLOAD-VALIDATION.md`, fix: `ops/fixes/2026-02-18-FIX-MINIO-HEALTHCHECK-CURL.md` |
| KI-002 | Upload falha com "Internal server error" por serializacao de `BigInt` na resposta (`size`) | resolvido | alto | fix: `ops/fixes/2026-02-17-FIX-UPLOAD-BIGINT.md` |
| KI-003 | Processamento no Studio falha com "Internal server error" por `BigInt` em `studio.service` | resolvido | alto | fix: `ops/fixes/2026-02-17-FIX-STUDIO-BIGINT.md` |
| KI-004 | Reincidencia de erro `BigInt` em respostas JSON de rotas diversas da API | substituido | alto | fix: `ops/fixes/2026-02-17-FIX-BIGINT-GLOBAL-SERIALIZATION.md`, revert: `ops/reverts.md` |
| KI-005 | Reincidencia residual de `BigInt` em serializacao JSON fora do interceptor global | resolvido | alto | fix: `ops/fixes/2026-02-17-FIX-BIGINT-TOJSON-BOOTSTRAP.md` |
| KI-006 | `npm run test` falha com `Error: spawn EPERM` ao iniciar workers do Jest em paralelo no ambiente local | resolvido | medio | fix: `ops/fixes/2026-02-17-FIX-JEST-EPERM-RUN-IN-BAND.md` |
| KI-007 | Inicializacao do scanner anti-malware falha com `clamscan_1.default is not a constructor`, desativando varredura | resolvido | alto | fix: `ops/fixes/2026-02-18-FIX-CLAMSCAN-CJS-IMPORT.md`, log: `api_smoke_err.log` |
| KI-008 | API falha com `Maximum call stack size exceeded` por recursao no interceptor global ao percorrer objetos com referencia circular | resolvido | alto | fix: `ops/fixes/2026-02-17-FIX-INTERCEPTOR-STACK-OVERFLOW.md`, revert: `ops/reverts.md` |
| KI-009 | Sistemas de conversao/documentos, notificacoes e e-mail estavam em placeholder/stub | resolvido | alto | fix: `ops/fixes/2026-02-17-FIX-REMOVE-PLACEHOLDERS-DOCS-EMAIL.md` |
| KI-010 | Falha historica de upload por leitura de `plan` com `subscription` ausente; protegido por teste de regressao no `FilesService` | resolvido | alto | fix: `ops/fixes/2026-02-18-FIX-UPLOAD-PLAN-FALLBACK-REGRESSION-TEST.md` |
| KI-011 | Bloqueio de CORS para `http://localhost:3002` no ambiente de desenvolvimento quando `CORS_ORIGINS` nao estava definido | resolvido | medio | fix: `ops/fixes/2026-02-18-FIX-CORS-LOCALHOST-3002-DEV.md` |
| KI-012 | Aviso de EOL do AWS SDK v2 nos servicos S3 (API e workers) durante testes/build | resolvido | medio | fix: `ops/fixes/2026-02-18-FIX-AWS-SDK-V3-S3-MIGRATION.md`, fix: `ops/fixes/2026-02-18-FIX-AWS-SDK-V3-SES-EMAIL-MIGRATION.md` |
| KI-013 | Instabilidade intermitente no build do web por erros de arquivo em `.next` (ENOTEMPTY/ENOENT) no Windows | resolvido | medio | fix: `ops/fixes/2026-02-18-FIX-WEB-BUILD-SAFE-NEXT-CLEANUP-RETRY.md` |
| KI-014 | Malware scanner declarado, mas nao integrado no fluxo real de upload (`FilesService`) | resolvido | alto | fix: `ops/fixes/2026-02-18-FIX-UPLOAD-MALWARE-SCAN-INTEGRATION.md` |
| KI-015 | Swagger publico em producao via `/api/docs` | resolvido | alto | fix: `ops/fixes/2026-02-18-FIX-SWAGGER-PRODUCTION-EXPOSURE.md` |
| KI-016 | Instabilidade intermitente no build de API/Workers por erro de limpeza de `dist` (`ENOTEMPTY`) no Windows | resolvido | medio | fix: `ops/fixes/2026-02-18-FIX-NEST-BUILD-SAFE-DIST-CLEANUP-RETRY.md` |
