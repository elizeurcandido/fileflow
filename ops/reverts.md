# Reverts

Registro de reversoes para rastrear o que foi desfeito, por que e qual o novo plano.

## Formato sugerido

### REV-XXX - Titulo curto
- Data: YYYY-MM-DD
- O que foi revertido:
- Por que foi revertido:
- Impacto:
- Novo plano:
- Links: commit/fix/issue

### REV-001 - Reversao da normalizacao recursiva de BigInt no interceptor
- Data: 2026-02-17
- O que foi revertido: funcao `normalizeBigInt` recursiva adicionada no interceptor global.
- Por que foi revertido: estourava pilha (`Maximum call stack size exceeded`) ao receber objetos com referencias circulares.
- Impacto: remove risco de loop infinito no interceptor; serializacao de `BigInt` continua coberta pelo patch global `BigInt.prototype.toJSON` no bootstrap.
- Novo plano: manter interceptor sem varredura recursiva e concentrar serializacao de `BigInt` no fallback global seguro.
- Links: fix: `ops/fixes/2026-02-17-FIX-BIGINT-GLOBAL-SERIALIZATION.md`, fix: `ops/fixes/2026-02-17-FIX-BIGINT-TOJSON-BOOTSTRAP.md`, fix: `ops/fixes/2026-02-17-FIX-INTERCEPTOR-STACK-OVERFLOW.md`

### REV-002 - Reversao da liberacao de `.env.example` no monorepo
- Data: 2026-02-18
- O que foi revertido: commit `fbb700d731bb1d4b048361ec13341ebfdde4b671` (`chore(env): versionar templates .env.example no monorepo`), incluindo regras `!.env.example`/`!**/.env.example` no `.gitignore` e arquivos `.env.example` adicionados.
- Por que foi revertido: a mudanca anterior foi aplicada sem registro de fix em `ops/fixes`, sem plano fechado para os dois problemas de configuracao e com risco de inconsistencias entre politica de ignore e governanca de segredos.
- Impacto: os templates `.env.example` deixam de ser rastreados ate a nova correcao; onboarding e referencia de variaveis passam a depender de documentacao temporaria.
- Novo plano: resolver explicitamente os 2 problemas em um novo fix auditavel: (1) manter bloqueio rigoroso de segredos (`.env` reais nunca versionados) e (2) versionar somente templates seguros (`.env.example`) com regra de `.gitignore` minimamente invasiva e validada.
- Links: commit revertido `fbb700d731bb1d4b048361ec13341ebfdde4b671`, fix: `ops/fixes/2026-02-18-FIX-ENV-EXAMPLE-MONOREPO.md`
