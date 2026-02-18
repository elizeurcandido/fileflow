const { Client } = require('pg');

async function run() {
    const client = new Client({
        connectionString: 'postgresql://fileflow:fileflow123@localhost:5432/fileflow',
    });

    await client.connect();

    await client.query('ALTER TABLE IF EXISTS teams ADD COLUMN IF NOT EXISTS slug VARCHAR(255)');
    await client.query("UPDATE teams SET slug = COALESCE(slug, regexp_replace(lower(name), '\\s+', '-', 'g') || '-' || substr(md5(random()::text),1,6)) WHERE slug IS NULL");
    await client.query('ALTER TABLE IF EXISTS teams ALTER COLUMN slug SET NOT NULL');
    await client.query('CREATE UNIQUE INDEX IF NOT EXISTS idx_teams_slug_unique ON teams(slug)');

    await client.query('ALTER TABLE IF EXISTS users ADD COLUMN IF NOT EXISTS team_id UUID');
    await client.query('CREATE INDEX IF NOT EXISTS idx_users_team_id ON users(team_id)');

    await client.query('ALTER TABLE IF EXISTS teams ALTER COLUMN tenant_id DROP NOT NULL');
    await client.query('ALTER TABLE IF EXISTS users ALTER COLUMN tenant_id DROP NOT NULL');

    await client.query(`
        UPDATE users u
        SET team_id = t.id
        FROM teams t
        WHERE u.team_id IS NULL
          AND t.tenant_id = u.tenant_id
    `);

    await client.end();
    console.log('DB_PATCH_OK');
}

run().catch((error) => {
    console.error('DB_PATCH_FAIL:', error.message);
    process.exit(1);
});
