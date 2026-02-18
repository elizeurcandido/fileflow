# Hardening Plan (2026-02-16)

## Fase 1 - Segurança e Operação Imediata (aplicada)
- CORS com allowlist explícita (`CORS_ORIGINS`) e bloqueio de origens não permitidas.
- Webhook Stripe do `web` validando assinatura e encaminhando payload para o backend (`/api/webhooks/stripe`).
- Bloqueio de uso acidental do `EmailService` stub em produção (exige `ALLOW_EMAIL_STUB_IN_PROD=true` para override).
- Atualização de `.env.example` com variáveis de segurança operacional.

## Fase 2 - Confiabilidade e Escala (aplicada)
- Migração dos serviços da API de `new PrismaClient()` para `PrismaService` singleton.
- Refatoração da validação de API key para hash determinístico com lookup direto por índice (`keyHash`), eliminando varredura `O(n)` por bcrypt.
- Ajuste de variáveis de ambiente para suportar `API_KEY_HASH_SECRET`.

### Itens ainda pendentes (fase 2.1)
- Padronizar logging estruturado com correlação de request/job.

## Fase 3 - Qualidade e Governança (pendente)
- Substituir testes placeholder por testes de comportamento reais.
- Cobertura mínima por módulo crítico (auth, billing, webhooks, files, jobs).
- Pipeline de segurança contínua (SAST/dependency audit/secret scanning).
