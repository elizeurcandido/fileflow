# Secrets Hardening Playbook

Status: mandatory for production.
Scope: API, Web, Workers, CI/CD, local operations.

## Objectives
- Stop storing production secrets in local `.env` files.
- Centralize secrets in a managed provider (Vault/Secrets Manager/Key Vault).
- Enforce rotation policy and access least privilege.
- Keep audit trail for reads, writes, and rotations.

## Required Controls
1. Managed secret provider
- Set `SECRETS_PROVIDER` in production (`aws-secrets-manager`, `hashicorp-vault`, `azure-key-vault`, `gcp-secret-manager`).
- `SECRETS_PROVIDER=dotenv` is forbidden in production.
- Production startup fails if `.env` is detected unless `ALLOW_DOTENV_IN_PRODUCTION=true` is explicitly set (break-glass only).

2. Rotation policy
- JWT secrets: every 90 days.
- Redis/S3 credentials: every 60 days.
- API key hash pepper (`API_KEY_HASH_SECRET`): every 90 days.
- Emergency rotation: immediate on incident or suspected leak.

3. Access policy
- Read-only runtime identity per service.
- Write/rotate access only for platform security role.
- No shared human account for secret changes.

4. Audit policy
- Enable provider audit logs for `GetSecret`, `PutSecret`, `RotateSecret`.
- Retain logs for at least 180 days.
- Alert on unusual access patterns (out-of-hours reads, repeated denied requests, cross-environment reads).

## Migration Steps (Operational)
1. Inventory all secrets currently in `apps/api/.env` and root `.env`.
2. Create secret objects in provider per environment (`dev`, `staging`, `prod`).
3. Update deployment pipeline to inject secrets from provider.
4. Set `SECRETS_PROVIDER` in each environment.
5. Remove production secret values from local `.env` files.
6. Rotate all keys once migration is complete.

## Incident Procedure (Leak Suspected)
1. Revoke and rotate affected secrets immediately.
2. Invalidate active tokens/sessions if JWT material is impacted.
3. Review provider audit logs for anomalous reads.
4. Open post-incident record with timeline and corrective actions.

## Local Development
- Use `.env` only for local development with non-production values.
- Never copy production secrets to local files.
- Keep `.env` ignored by git (already configured).
