#!/usr/bin/env node

/**
 * Safe Prisma deploy guard.
 *
 * Prevents production deploy when migration directories are inconsistent,
 * which can cause drift and risky operations.
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const rootDir = path.resolve(__dirname, '..');
const schemaPath = path.join(rootDir, 'prisma', 'schema.prisma');
const prismaMigrationsDir = path.join(rootDir, 'prisma', 'migrations');
const legacyMigrationsDir = path.join(rootDir, 'migrations');

function listSqlFiles(dir) {
    if (!fs.existsSync(dir)) return [];
    return fs.readdirSync(dir).filter((file) => file.endsWith('.sql'));
}

function fail(message) {
    console.error(`\n❌ ${message}\n`);
    process.exit(1);
}

if (!fs.existsSync(schemaPath)) {
    fail(`Schema Prisma não encontrado em: ${schemaPath}`);
}

const hasPrismaMigrations = fs.existsSync(prismaMigrationsDir);
const legacySqlFiles = listSqlFiles(legacyMigrationsDir);

if (!hasPrismaMigrations && legacySqlFiles.length > 0) {
    fail(
        [
            'Diretórios de migração inconsistentes detectados.',
            'Foram encontrados arquivos SQL em packages/database/migrations, mas o Prisma espera migrations em packages/database/prisma/migrations.',
            'Deploy bloqueado para evitar drift/reset de banco em produção.',
            '',
            'Ação recomendada:',
            '1) Definir diretório canônico: prisma/migrations',
            '2) Baseline/sincronizar histórico antes de novo deploy',
            '3) Validar com: npm run db:migrate:status',
            '4) Só então rodar: npm run db:migrate:deploy:force',
        ].join('\n')
    );
}

if (hasPrismaMigrations && legacySqlFiles.length > 0) {
    fail(
        [
            'Dois diretórios de migração ativos detectados (migrations e prisma/migrations).',
            'Isso cria ambiguidade e risco operacional em deploy.',
            'Mantenha apenas prisma/migrations como fonte de verdade para Prisma.',
        ].join('\n')
    );
}

console.log('🔍 Verificando status de migrações...');
const statusResult = spawnSync(
    'npx',
    ['prisma', 'migrate', 'status', `--schema=${schemaPath}`],
    { stdio: 'inherit', shell: true }
);

if (statusResult.status !== 0) {
    fail('Falha na validação de status das migrações. Deploy interrompido por segurança.');
}

console.log('\n🚀 Aplicando migrações Prisma em modo deploy...');
const deployResult = spawnSync(
    'npx',
    ['prisma', 'migrate', 'deploy', `--schema=${schemaPath}`],
    { stdio: 'inherit', shell: true }
);

if (deployResult.status !== 0) {
    fail('prisma migrate deploy falhou.');
}

console.log('\n✅ Migrações aplicadas com segurança.');
