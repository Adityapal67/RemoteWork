import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readJsonFile, readJsonFileIfExists, writeJsonFile } from '../../src/lib/json-file.js';

const dir = mkdtempSync(join(tmpdir(), 'agentbridge-json-'));
const path = join(dir, 'config.json');
assert.deepEqual(readJsonFileIfExists(path, { a: 1 }), { a: 1 });
writeJsonFile(path, { ntfyTopic: 't' });
assert.equal(readJsonFile(path).ntfyTopic, 't');
writeFileSync(path, '{not json');
assert.deepEqual(readJsonFile(path, { ok: true }), { ok: true });
console.log('json-file.test.mjs ok');
