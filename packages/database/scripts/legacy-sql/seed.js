#!/usr/bin/env node

/**
 * Archived legacy SQL seed script.
 *
 * Deprecated in favor of Prisma seed at ./prisma/seed.ts.
 * Kept only for historical reference.
 */

const { Client } = require('pg');

async function seedDatabase() {
    const client = new Client({
        connectionString: process.env.DATABASE_URL || 'postgresql://fileflow:fileflow123@localhost:5432/fileflow',
    });

    try {
        await client.connect();
        console.log('Connected to database');

        console.log('Creating legacy demo tenant...');
        const tenantResult = await client.query(`
      INSERT INTO tenants (name, slug)
      VALUES ('Demo Company', 'demo-company')
      ON CONFLICT (slug) DO NOTHING
      RETURNING id
    `);

        if (tenantResult.rows.length === 0) {
            console.log('Legacy demo tenant already exists');
            return;
        }

        const tenantId = tenantResult.rows[0].id;

        await client.query(
            `
      INSERT INTO users (tenant_id, email, password_hash, name, role, email_verified)
      VALUES (
        $1,
        'demo@fileflow.com',
        '$2b$10$9vZX8LqZQ8YQZxZQZxZxZeP0L0L0L0L0L0L0L0L0L0L0L0L0L0L0',
        'Demo User',
        'OWNER',
        true
      )
      ON CONFLICT (tenant_id, email) DO NOTHING
    `,
            [tenantId]
        );

        console.log('Legacy seed completed.');
    } catch (error) {
        console.error('Legacy seed failed:', error);
        process.exit(1);
    } finally {
        await client.end();
    }
}

seedDatabase();
