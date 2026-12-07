import { accessSync, constants, existsSync, readFileSync, statSync } from 'node:fs';
import { delimiter, join, resolve } from 'node:path';

export const isWindows = process.platform === 'win32';
export const isMac = process.platform === 'darwin';
export const isLinux = process.platform === 'linux';

export function isWSL() {
  if (!isLinux) return false;
  if (process.env.WSL_DISTRO_NAME || process.env.WSL_INTEROP) return true;
  try { return /microsoft/i.test(readFileSync('/proc/version', 'utf8')); } catch { return false; }
}

export function platformName() {
  if (isWindows) return 'Windows';
  if (isMac) return 'macOS';
  if (isWSL()) return 'WSL';
  if (isLinux) return 'Linux';
  return process.platform;
}

export function commandExists(command) {
  const extensions = isWindows
    ? (process.env.PATHEXT || '.EXE;.CMD;.BAT;.COM').split(';').filter(Boolean)
    : [''];
  const hasPath = /[\\/]/.test(command);
  const directories = hasPath ? [''] : (process.env.PATH || '').split(delimiter);
  for (const directory of directories) {
    for (const extension of extensions) {
      const candidate = hasPath ? command : join(directory, command + extension);
      try {
        if (!existsSync(candidate) || !statSync(candidate).isFile()) continue;
        if (!isWindows) accessSync(candidate, constants.X_OK);
        return true;
      } catch {}
    }
  }
  return false;
}

export function findCloudflared(root = process.cwd()) {
  // The bundled binary is a Linux x86-64 build, so it is only usable on Linux/WSL.
  if (isLinux && existsSync(resolve(root, '.tools/cloudflared'))) return resolve(root, '.tools/cloudflared');
  if (isWindows && existsSync(resolve(root, '.tools/cloudflared.exe'))) return resolve(root, '.tools/cloudflared.exe');
  return commandExists('cloudflared') ? 'cloudflared' : null;
}

export function cloudflaredHint() {
  if (isWindows) return [
    'cloudflared is not installed. Run:',
    '  npm run setup:cloudflared',
    'Or: winget install --id Cloudflare.cloudflared',
    'Alternatively use private Tailscale Serve instead of the tunnel.'
  ].join('\n');
  if (isMac) return [
    'cloudflared is not installed. Run:',
    '  npm run setup:cloudflared',
    'Or: brew install cloudflared',
    'Alternatively use private Tailscale Serve instead of the tunnel.'
  ].join('\n');
  return [
    'cloudflared is not installed. Run:',
    '  npm run setup:cloudflared',
    'Alternatively use private Tailscale Serve instead of the tunnel.'
  ].join('\n');
}

export function normalizeProjectPath(input) {
  let value = String(input ?? '').trim();
  if (!value) return value;
  if (!isWindows && isWSL() && /^[A-Za-z]:[\\/]/.test(value)) {
    value = `/mnt/${value[0].toLowerCase()}/${value.slice(3).replace(/\\/g, '/')}`;
  } else if (isWindows) {
    const mounted = /^\/mnt\/([a-z])\/(.*)$/i.exec(value);
    if (mounted) value = `${mounted[1].toUpperCase()}:\\${mounted[2].replace(/\//g, '\\')}`;
  }
  return resolve(value);
}
