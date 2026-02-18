#!/usr/bin/env node

/**
 * Archived legacy SQL migration script.
 *
 * Deprecated in favor of Prisma migrations in ./prisma/migrations.
 * Kept only for historical reference.
 */

const { Client } = require('pg');
const fs = require('fs');
const path = require('path');

async function runMigrations() {
    const client = new Client({
        connectionString: process.env.DATABASE_URL || 'postgresql://fileflow:fileflow123@localhost:5432/fileflow',
    });

    try {
        await client.connect();
        console.log('Connected to database');

        const schemaPath = path.join(__dirname, '..', '..', 'schema.sql');
        const schema = fs.readFileSync(schemaPath, 'utf8');

        console.log('Running legacy schema migration...');
        await client.query(schema);

        const seedPath = path.join(__dirname, '..', '..', 'seed.sql');
        if (fs.existsSync(seedPath)) {
            const seed = fs.readFileSync(seedPath, 'utf8');
            console.log('Running legacy seed data...');
            await client.query(seed);
        }

        console.log('Legacy SQL migration script completed.');
    } catch (error) {
        console.error('Legacy SQL migration failed:', error);
        process.exit(1);
    } finally {
        await client.end();
    }
}

runMigrations();
