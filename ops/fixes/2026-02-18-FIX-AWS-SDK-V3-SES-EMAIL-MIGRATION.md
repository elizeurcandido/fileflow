# FIX - AWS SDK v3 SES Email Migration

- Data: 2026-02-18
- Status: concluido
- Escopo: API (`EmailService`)

## Contexto

Mesmo apos a migracao de S3 para AWS SDK v3, ainda havia uso remanescente de `aws-sdk` v2 no envio de e-mails:

- `apps/api/src/email/email.service.ts` importava `aws-sdk` e usava `AWS.SES`.
- `apps/api/package.json` ainda declarava a dependencia `aws-sdk`.

Isso mantinha warning de EOL em runtime e risco de manutencao/seguranca.

## Causa raiz

Migracao de SDK foi parcial (S3), sem cobrir o caminho de e-mail (SES).

## Mudancas aplicadas

1. Migracao do `EmailService` para AWS SDK v3:
   - `import { SESClient, SendEmailCommand } from '@aws-sdk/client-ses'`
   - Substituicao de `AWS.SES` por `SESClient`
   - Substituicao de `ses.sendEmail(...).promise()` por `ses.send(new SendEmailCommand(...))`
2. Remocao da dependencia v2 e adicao da v3:
   - `apps/api/package.json`: `aws-sdk` removido
   - `apps/api/package.json`: `@aws-sdk/client-ses` adicionado
3. Atualizacao de lockfile:
   - `package-lock.json` atualizado apos install

## Validacao

- `npm.cmd run lint --workspace=apps/api`
- `npm.cmd run test --workspace=apps/api`
- `npm.cmd run build --workspace=apps/api`

Todos passaram.

## Impacto

- Elimina uso remanescente do AWS SDK v2 no servico de e-mail.
- Reduz risco de compatibilidade e manutencao associado a dependencia em EOL.
