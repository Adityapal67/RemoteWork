import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

export function readPackageInfo(root = fileURLToPath(new URL('../..', import.meta.url))) {
  return JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
}

export function clientInfo(pkg = readPackageInfo()) {
  return { name: pkg.name || 'agentbridge', version: pkg.version || '0.0.0' };
}
