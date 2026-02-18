const cp = require('child_process');
const fs = require('fs');
const path = require('path');

console.log('Starting API...');

// Load .env manually to debug
const envPath = path.join(__dirname, '.env');
const env = { ...process.env };
if (fs.existsSync(envPath)) {
    console.log('Loading .env from', envPath);
    const content = fs.readFileSync(envPath, 'utf8');
    content.split('\n').forEach(line => {
        const [key, ...parts] = line.split('=');
        if (key && parts.length > 0) {
            env[key.trim()] = parts.join('=').trim();
        }
    });
} else {
    console.log('.env not found at', envPath);
}

const mainPath = path.join(__dirname, 'dist', 'apps', 'api', 'src', 'main.js');
const startMode = process.env.DEBUG_START_MODE || 'inline';

Object.keys(env).forEach((key) => {
    process.env[key] = env[key];
});

if (!fs.existsSync(mainPath)) {
    console.error('Compiled entry not found:', mainPath);
    process.exit(1);
}

if (startMode === 'child') {
    const child = cp.spawn(process.execPath, [mainPath], {
        cwd: __dirname,
        env,
        stdio: 'pipe',
    });

    const outStream = fs.createWriteStream(path.join(__dirname, 'debug_out.log'));

    child.stdout.on('data', (data) => {
        const s = data.toString();
        console.log('STDOUT:', s);
        outStream.write('STDOUT: ' + s);
    });

    child.stderr.on('data', (data) => {
        const s = data.toString();
        console.log('STDERR:', s);
        outStream.write('STDERR: ' + s);
    });

    child.on('close', (code) => {
        console.log(`Child exited with code ${code}`);
        outStream.end();
    });

    const autoKillMs = Number(process.env.DEBUG_AUTO_KILL_MS || 0);
    if (autoKillMs > 0) {
        setTimeout(() => {
            console.log(`Timeout (${autoKillMs}ms), killing child`);
            child.kill();
        }, autoKillMs);
    }
} else {
    console.log('Starting in inline mode (no child process)');
    require(mainPath);
}
