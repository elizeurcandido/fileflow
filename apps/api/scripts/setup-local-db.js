const { Client } = require('pg');

async function run() {
    const admin = new Client({
        host: 'localhost',
        port: 5432,
        user: 'postgres',
        password: 'postgres',
        database: 'postgres',
    });

    await admin.connect();

    try {
        await admin.query(`CREATE ROLE fileflow LOGIN PASSWORD 'fileflow123'`);
        console.log('ROLE_CREATED:fileflow');
    } catch (e) {
        if (/already exists|já existe/i.test(e.message)) {
            console.log('ROLE_EXISTS:fileflow');
        } else {
            throw e;
        }
    }

    await admin.query(`ALTER ROLE fileflow WITH LOGIN PASSWORD 'fileflow123'`);
    console.log('ROLE_PASSWORD_SET:fileflow');

    const dbCheck = await admin.query(
        `SELECT 1 FROM pg_database WHERE datname = 'fileflow'`,
    );

    if (dbCheck.rowCount === 0) {
        await admin.query(`CREATE DATABASE fileflow OWNER fileflow`);
        console.log('DB_CREATED:fileflow');
    } else {
        console.log('DB_EXISTS:fileflow');
    }

    await admin.end();

    const appConn = new Client({
        connectionString: 'postgresql://fileflow:fileflow123@localhost:5432/fileflow',
    });

    await appConn.connect();
    const row = await appConn.query(
        'select current_user as user, current_database() as db',
    );
    await appConn.end();

    console.log('PG_AUTH_OK', row.rows[0]);
}

run().catch((e) => {
    console.error('SETUP_LOCAL_DB_FAIL:', e.message);
    process.exit(1);
});
