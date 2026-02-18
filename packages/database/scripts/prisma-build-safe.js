const { existsSync } = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

function hasGeneratedClient() {
  const candidates = [
    path.resolve(__dirname, '..', 'node_modules', '.prisma', 'client', 'index.d.ts'),
    path.resolve(__dirname, '..', '..', '..', 'node_modules', '.prisma', 'client', 'index.d.ts'),
  ];

  return candidates.some((candidate) => existsSync(candidate));
}

function runPrismaGenerate() {
  const prismaCli = require.resolve('prisma/build/index.js');
  const args = [prismaCli, 'generate', '--schema=./prisma/schema.prisma'];

  return spawnSync(process.execPath, args, {
    stdio: 'inherit',
    cwd: path.resolve(__dirname, '..'),
    env: process.env,
  });
}

const result = runPrismaGenerate();

if (result.status === 0) {
  process.exit(0);
}

if (hasGeneratedClient()) {
  console.warn(
    '[database:build] prisma generate falhou, mas Prisma Client já existe. Continuando build para não bloquear o monorepo.'
  );
  process.exit(0);
}

process.exit(result.status || 1);
