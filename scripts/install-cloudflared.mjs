import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const tools = join(root, '.tools');
const force = process.argv.includes('--force');
const arch = process.arch === 'x64' ? 'amd64' : process.arch === 'arm64' ? 'arm64' : null;

let asset;
let target;
if (process.platform === 'linux' && arch) {
  asset = `cloudflared-linux-${arch}`;
  target = join(tools, 'cloudflared');
} else if (process.platform === 'darwin' && arch) {
  asset = `cloudflared-darwin-${arch}.tgz`;
  target = join(tools, 'cloudflared');
} else if (process.platform === 'win32' && process.arch === 'x64') {
  asset = 'cloudflared-windows-amd64.exe';
  target = join(tools, 'cloudflared.exe');
} else {
  console.error(`No prebuilt cloudflared for ${process.platform}/${process.arch}.`);
  console.error('Install it manually from https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/');
  process.exit(1);
}

function verify() {
  if (!existsSync(target)) return false;
  const result = spawnSync(target, ['--version'], { encoding: 'utf8' });
  if (result.status !== 0) return false;
  console.log(`cloudflared ready: ${target}`);
  console.log(result.stdout.trim());
  return true;
}

if (!force && verify()) process.exit(0);

mkdirSync(tools, { recursive: true });
const url = `https://github.com/cloudflare/cloudflared/releases/latest/download/${asset}`;
console.log(`Downloading ${asset} ...`);
let response;
try {
  response = await fetch(url, { redirect: 'follow' });
} catch (error) {
  console.error(`Download failed: ${error.message}`);
  console.error('Check your internet connection, or install cloudflared manually.');
  process.exit(1);
}
if (!response.ok) {
  console.error(`Download failed: HTTP ${response.status} for ${url}`);
  process.exit(1);
}
const data = Buffer.from(await response.arrayBuffer());

if (asset.endsWith('.tgz')) {
  const archive = join(tmpdir(), `agentbridge-cloudflared-${process.pid}.tgz`);
  writeFileSync(archive, data);
  const extracted = spawnSync('tar', ['-xzf', archive, '-C', tools], { stdio: 'inherit' });
  rmSync(archive, { force: true });
  if (extracted.status !== 0) {
    console.error('Could not extract the cloudflared archive.');
    process.exit(1);
  }
} else {
  writeFileSync(target, data, { mode: 0o755 });
}
try { chmodSync(target, 0o755); } catch {}

if (!verify()) {
  console.error('The downloaded cloudflared binary did not run on this system.');
  console.error('Install it manually from https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/');
  process.exit(1);
}
