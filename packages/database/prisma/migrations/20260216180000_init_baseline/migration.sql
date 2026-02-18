-- Baseline migration (no-op).
-- This marks existing production schemas as managed by Prisma migrations.
-- For existing databases, run:
--   npm run db:migrate:baseline
--
-- Note: in this offline environment we could not auto-generate the full SQL
-- baseline via `prisma migrate diff` due blocked engine download.
SELECT 1;
