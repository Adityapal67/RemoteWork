import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ensurePrivateFile } from '../../src/lib/file-mode.js';

const path = join(mkdtempSync(join(tmpdir(), 'ab-mode-')), 'token');
writeFileSync(path, 'secret', { mode: 0o644 });
assert.equal(ensurePrivateFile(path), true);
if (process.platform !== 'win32') assert.equal(statSync(path).mode & 0o777, 0o600);
console.log('file-mode.test.mjs ok');
