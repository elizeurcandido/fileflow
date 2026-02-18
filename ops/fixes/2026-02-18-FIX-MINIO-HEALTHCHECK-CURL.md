# FIX-MINIO-HEALTHCHECK-CURL

- Data: 2026-02-18
- Issue: KI-001
- Status: resolvido

## Contexto
O upload ja estava funcional, mas o container `fileflow-minio` aparecia como `unhealthy` no Docker.

## Causa raiz provavel
O healthcheck do MinIO em `docker-compose.yml` usava `wget`, mas a imagem atual nao inclui esse binario.
Resultado: falso negativo de health (`/bin/sh: wget: command not found`).

## Mudanca aplicada (menor diff)
- Arquivo: `docker-compose.yml`
- Ajuste:
  - healthcheck do MinIO alterado de `wget` para `curl`:
  - `curl -fsS http://localhost:9000/minio/health/live >/dev/null || exit 1`

## Validacao
1. `docker inspect fileflow-minio --format "{{json .Config.Healthcheck.Test}}"` mostrou o novo probe com `curl`.
2. `docker compose up -d minio` para recriar o container com a configuracao nova.
3. `docker ps` mostrou `fileflow-minio` como `healthy`.
