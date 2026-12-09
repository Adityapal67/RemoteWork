import { existsSync, readFileSync, writeFileSync } from 'node:fs';

export function readJsonFile(path, fallback = {}) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    return fallback;
  }
}

export function writeJsonFile(path, value, mode = 0o600) {
  writeFileSync(path, JSON.stringify(value, null, 2), { mode });
}

export function readJsonFileIfExists(path, fallback = {}) {
  if (!existsSync(path)) return fallback;
  return readJsonFile(path, fallback);
}
