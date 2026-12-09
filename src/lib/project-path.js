import { statSync } from 'node:fs';
import { normalizeProjectPath } from '../platform.js';

export function inspectProjectPath(input) {
  const raw = String(input || '').trim();
  if (!raw) return { error: 'Project path and task required' };
  const cwd = normalizeProjectPath(raw);
  try {
    if (!statSync(cwd).isDirectory()) return { error: 'Project path and task required' };
  } catch {
    return { error: 'Project path and task required' };
  }
  return { cwd };
}
