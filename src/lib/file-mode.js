import { chmodSync, existsSync } from 'node:fs';

export function ensurePrivateFile(path, mode = 0o600) {
  if (!path || !existsSync(path)) return false;
  try {
    chmodSync(path, mode);
    return true;
  } catch {
    return false;
  }
}

export function ensurePrivateFiles(paths, mode = 0o600) {
  return (paths || []).filter(path => ensurePrivateFile(path, mode));
}
