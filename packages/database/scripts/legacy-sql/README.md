# Legacy SQL Scripts (Archived)

These scripts were kept only for historical reference.

Active database workflow uses Prisma:
- migrations: `packages/database/prisma/migrations/`
- deploy guard: `packages/database/scripts/prisma-safe-deploy.js`
- seed: `packages/database/prisma/seed.ts`

Do not use legacy SQL scripts in deploy pipelines.
