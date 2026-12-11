import { spawn } from 'cross-spawn';
import { fileURLToPath } from 'node:url';
import { cloudflaredHint, findCloudflared } from './platform.js';
import { DEFAULT_PORT, TUNNEL_TIMEOUT_MS } from './lib/constants.js';
import { extractTryCloudflareUrl } from './lib/public-url.js';
import { readJsonFileIfExists, writeJsonFile } from './lib/json-file.js';
import { defaultStateDir, ensureStateDir, statePaths } from './lib/state-dir.js';

const stateDir = defaultStateDir();
const port = Number(process.env.AGENTBRIDGE_PORT || DEFAULT_PORT);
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
}, TUNNEL_TIMEOUT_MS);

function onOutput(chunk) {
  logBuffer = (logBuffer + chunk.toString()).slice(-5000);
  if (started) return;
  const publicUrl = extractTryCloudflareUrl(logBuffer);
  if (!publicUrl) return;
  started = true;
  clearTimeout(timeout);
  ensureStateDir(stateDir);
  const configPath = statePaths(stateDir).config;
  const config = readJsonFileIfExists(configPath, {});
  config.publicUrl = publicUrl;
  writeJsonFile(configPath, config);
  console.log(`Phone address: ${publicUrl}`);
  console.log('Keep this terminal open.');
  console.log('On the laptop dashboard: Settings → Show pairing QR, then scan it with this phone.');
  console.log('The tunnel URL changes when you restart. Generate a new QR to pair again.');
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
