-- Add file hash support for deduplication
ALTER TABLE "files"
ADD COLUMN IF NOT EXISTS "fileHash" TEXT;

-- Speed up lookup by team + hash
CREATE INDEX IF NOT EXISTS "files_teamId_fileHash_idx"
ON "files"("teamId", "fileHash");

-- Enforce deduplication for active files only
CREATE UNIQUE INDEX IF NOT EXISTS "files_team_fileHash_active_unique"
ON "files"("teamId", "fileHash")
WHERE "deletedAt" IS NULL AND "fileHash" IS NOT NULL;
