# FIX-ENV-EXAMPLE-MONOREPO - Versionamento de templates `.env.example` no monorepo

## Status
DESFEITO em 2026-02-18 via `REV-002` (ver `ops/reverts.md`).

## Problema
Nao havia templates `.env.example` versionados para todas as apps/pacotes, dificultando onboarding e padronizacao de variaveis.

## Sintoma
Times locais/CI ficavam sem referencia unica das variaveis necessarias por pacote.

## Causa raiz
Ausencia de contrato versionado de ambiente por app/pacote no repositorio.

## Solucao
Foi adicionado versionamento de `.env.example` no root e em pacotes do monorepo, junto de excecoes no `.gitignore`.

## Arquivos
- `.gitignore`
- `.env.example`
- `apps/api/.env.example`
- `apps/web/.env.example`
- `packages/database/.env.example`

## Teste
- Conferencia manual de rastreamento dos arquivos via Git.

## Riscos
- Divergencia entre politica de ignore e governanca de segredos se a regra nao for minimamente restritiva.

## Como reverter
- `git revert fbb700d731bb1d4b048361ec13341ebfdde4b671`

## Revert
- Revertido por `REV-002` em `ops/reverts.md`.
