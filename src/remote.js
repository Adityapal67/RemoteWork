import { spawn } from 'cross-spawn';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { cloudflaredHint, findCloudflared } from './platform.js';

const stateDir = process.env.AGENTBRIDGE_STATE_DIR || join(homedir(), '.agentbridge');
const port = Number(process.env.AGENTBRIDGE_PORT || 4317);
const projectRoot = fileURLToPath(new URL('..', import.meta.url));
const cloudflared = findCloudflared(projectRoot);
const serverPath = fileURLToPath(new URL('./server.js', import.meta.url));

if (!cloudflared) {
  console.error(cloudflaredHint());
  process.exit(1);
}

const tunnel = spawn(cloudflared, ['tunnel', '--no-autoupdate', '--url', `http://127.0.0.1:${port}`], {
  stdio: ['ignore', 'pipe', 'pipe']
});

let server;
let started = false;
let logBuffer = '';
const timeout = setTimeout(() => {
  if (!started) {
    console.error('Cloudflare did not provide a tunnel URL within 45 seconds.');
    tunnel.kill('SIGTERM');
    server?.kill('SIGTERM');
    process.exitCode = 1;
    setTimeout(() => process.exit(1), 2000).unref();
  }
}, 45000);

function onOutput(chunk) {
  logBuffer = (logBuffer + chunk.toString()).slice(-5000);
  if (started) return;
  const match = /https:\/\/[a-z0-9-]+\.trycloudflare\.com/.exec(logBuffer);
  if (!match) return;
  started = true;
  clearTimeout(timeout);
  const publicUrl = match[0];
  mkdirSync(stateDir, { recursive: true, mode: 0o700 });
  const configPath = join(stateDir, 'config.json');
  let config = {};
  try { if (existsSync(configPath)) config = JSON.parse(readFileSync(configPath, 'utf8')); } catch { config = {}; }
  config.publicUrl = publicUrl;
  writeFileSync(configPath, JSON.stringify(config, null, 2), { mode: 0o600 });
  console.log(`Phone address: ${publicUrl}`);
  console.log('Keep this terminal open. Open the address on your phone and pair it using a code from the laptop dashboard.');
  server = spawn(process.execPath, [serverPath], {
    stdio: 'inherit', env: { ...process.env, AGENTBRIDGE_PUBLIC_URL: publicUrl, AGENTBRIDGE_PORT: String(port) }
  });
  server.on('exit', code => {
    tunnel.kill('SIGTERM');
    process.exitCode = code || 0;
  });
}

tunnel.stdout.on('data', onOutput);
tunnel.stderr.on('data', onOutput);
tunnel.on('error', error => {
  clearTimeout(timeout);
  console.error(`Cannot start cloudflared: ${error.message}`);
  console.error('Run "npm run setup:cloudflared -- --force" to download the build for this OS, or install cloudflared manually.');
  process.exitCode = 1;
});
tunnel.on('exit', code => {
  clearTimeout(timeout);
  if (!started) console.error(`Cloudflare tunnel exited before connection (${code}).`);
  if (server && !server.killed) server.kill('SIGTERM');
  if (code && !process.exitCode) process.exitCode = code;
});

for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => {
  server?.kill('SIGTERM');
  tunnel.kill('SIGTERM');
  setTimeout(() => process.exit(), 2000).unref();
});
