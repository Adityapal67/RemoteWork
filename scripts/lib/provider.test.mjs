import assert from 'node:assert/strict';
import { sessionProvider } from '../../src/lib/provider.js';

assert.equal(sessionProvider('opencode'), 'opencode');
assert.equal(sessionProvider('codex'), 'codex');
assert.equal(sessionProvider('nope'), 'codex');
console.log('provider.test.mjs ok');
