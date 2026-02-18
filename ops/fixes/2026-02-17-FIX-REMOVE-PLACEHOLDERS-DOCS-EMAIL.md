# FIX - Remove Placeholders (Document Conversion + Email + Notifications)

- Data: 2026-02-17
- ID: FIX-REMOVE-PLACEHOLDERS-DOCS-EMAIL
- Status: aplicado

## Contexto

Havia implementacoes placeholder/stub em pontos criticos:

- `apps/workers/src/processors/document.processor.ts` gerava PDF vazio para `docx-to-pdf`, `xlsx-to-pdf` e `html-to-pdf`.
- `apps/api/src/email/email.service.ts` operava somente em modo STUB.
- `apps/api/src/history/history-cleanup.service.ts` tinha TODO para notificacao de expiracao.
- `apps/api/src/auth/auth.service.spec.ts` tinha apenas teste placeholder.

## Reproducao observada

1. Busca no codigo identificou marcadores:
   - comentarios de placeholder em `document.processor.ts`
   - `EmailService running in STUB mode`
   - TODO em `history-cleanup.service.ts`
   - `placeholder test` em `auth.service.spec.ts`
2. Em logs locais, havia warning de STUB no email (`apps/api/debug_out.log`).

## Causa raiz provavel

Implementacao inicial foi deixada como scaffolding para viabilizar fluxo end-to-end sem dependencias externas (LibreOffice/SES/servico de notificacao), mas nao foi fechada depois.

## Mudancas aplicadas

### 1) Conversao real de documentos
Arquivo: `apps/workers/src/processors/document.processor.ts`

- `docx-to-pdf`, `xlsx-to-pdf` e `html-to-pdf` agora:
  - baixam arquivo de entrada do S3
  - executam conversao real via `soffice/libreoffice --headless --convert-to pdf`
  - fazem upload do PDF convertido
- Adicionados helpers internos:
  - `convertOfficeBufferToPdf`
  - `resolveBinary`
  - `runCommand`
- Mantido tratamento de erro/progresso e persistencia de `outputFile`.

### 2) EmailService sem STUB
Arquivo: `apps/api/src/email/email.service.ts`

- Removido modo STUB.
- Implementado envio real com AWS SES (`aws-sdk` ja existente no projeto).
- Resolucao de destinatarios por time:
  - owner + membros (deduplicado)
  - opcionalmente prioriza email especifico.
- Metodos publicos existentes mantidos e agora enviam mensagens reais.

### 3) Integracao de notificacao de expiracao
Arquivos:
- `apps/api/src/history/history-cleanup.service.ts`
- `apps/api/src/history/history.module.ts`
- `apps/api/src/email/email.module.ts`

- `notifyExpirationSoon` agora envia email real via `EmailService`.
- `HistoryModule` passou a importar `EmailModule`.
- `EmailModule` passou a importar `PrismaModule` para resolver destinatarios.

### 4) Testes reais de AuthService
Arquivo: `apps/api/src/auth/auth.service.spec.ts`

- Removido teste placeholder.
- Adicionados testes para:
  - register com sucesso
  - register com email duplicado (ConflictException)
  - login com sucesso
  - login com senha invalida (UnauthorizedException)

## Riscos e trade-offs

- Conversao de documentos depende de `soffice/libreoffice` instalado no host dos workers.
- Envio de email depende de `EMAIL_FROM` e credenciais AWS/SES validas.
- Em ambiente sem SES configurado, as chamadas de email falharao explicitamente (falha visivel, nao silenciosa).

## Validacao sugerida

1. Upload de `.docx/.xlsx/.html` e execucao dos jobs de conversao.
2. Verificar se PDF gerado contem conteudo convertido (nao vazio).
3. Disparar rotina `notifyExpirationSoon` em ambiente de teste e confirmar envio via SES.
4. Rodar `lint`, `test`, `build` no monorepo.

## Links

- Known issue atualizado: `ops/known-issues.md` (KI-009)
