const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const projectRoot = path.resolve(__dirname, '..');
const nestCli = require.resolve('@nestjs/cli/bin/nest.js');
const distDir = path.join(projectRoot, 'dist');
const maxAttempts = 5;

function runBuild() {
  return spawnSync(process.execPath, [nestCli, 'build'], {
    cwd: projectRoot,
    stdio: 'inherit',
    env: process.env,
  });
}

function cleanupDistDir() {
  for (let i = 0; i < 3; i += 1) {
    try {
      fs.rmSync(distDir, {
        recursive: true,
        force: true,
        maxRetries: 10,
        retryDelay: 200,
      });
    } catch (_) {
      // Best effort cleanup.
    }

    if (!fs.existsSync(distDir)) {
      return true;
    }
  }

  return false;
}

for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
  if (attempt > 1) {
    console.warn(`[workers:build] tentativa ${attempt}/${maxAttempts} apos falha transitoria...`);
  }

  const cleaned = cleanupDistDir();
  if (!cleaned) {
    console.warn('[workers:build] aviso: dist nao foi removido completamente antes do build');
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
