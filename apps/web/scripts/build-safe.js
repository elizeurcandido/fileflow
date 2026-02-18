const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const projectRoot = path.resolve(__dirname, '..');
const nextCli = require.resolve('next/dist/bin/next');
const nextDir = path.join(projectRoot, '.next');
const maxAttempts = 3;

function runBuild() {
  return spawnSync(process.execPath, [nextCli, 'build'], {
    cwd: projectRoot,
    stdio: 'inherit',
    env: process.env,
  });
}

function cleanupNextDir() {
  try {
    fs.rmSync(nextDir, { recursive: true, force: true });
  } catch (_) {
    // Best effort cleanup.
  }
}

for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
  if (attempt > 1) {
    console.warn(`[web:build] tentativa ${attempt}/${maxAttempts} após falha transitória...`);
  }

  cleanupNextDir();
  const result = runBuild();

  if (result.status === 0) {
    process.exit(0);
  }

  if (attempt === maxAttempts) {
    process.exit(result.status || 1);
  }
}

process.exit(1);
