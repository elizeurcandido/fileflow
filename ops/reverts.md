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
