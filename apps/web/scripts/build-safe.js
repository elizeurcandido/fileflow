const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const projectRoot = path.resolve(__dirname, '..');
const nextCli = require.resolve('next/dist/bin/next');
const nextDir = path.join(projectRoot, '.next');
const maxAttempts = 5;

function runBuild() {
  return spawnSync(process.execPath, [nextCli, 'build'], {
    cwd: projectRoot,
    stdio: 'inherit',
    env: {
      ...process.env,
      NEXT_DISABLE_SWC_WORKER: '1',
    },
  });
}

function cleanupNextDir() {
  for (let i = 0; i < 3; i += 1) {
    try {
      fs.rmSync(nextDir, {
        recursive: true,
        force: true,
        maxRetries: 10,
        retryDelay: 200,
      });
    } catch (_) {
      // Best effort cleanup.
    }

    if (!fs.existsSync(nextDir)) {
      return true;
    }
  }

  return false;
}

for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
  if (attempt > 1) {
    console.warn(`[web:build] tentativa ${attempt}/${maxAttempts} apos falha transitoria...`);
  }

  const cleaned = cleanupNextDir();
  if (!cleaned) {
    console.warn('[web:build] aviso: .next nao foi removido completamente antes do build');
  }

  const result = runBuild();

  if (result.status === 0) {
    process.exit(0);
  }

  if (attempt === maxAttempts) {
    process.exit(result.status || 1);
  }
}

process.exit(1);
