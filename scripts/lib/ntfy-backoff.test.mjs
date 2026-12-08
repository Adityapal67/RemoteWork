import assert from 'node:assert/strict';
import { ntfyRetryDelay } from '../../src/lib/ntfy-backoff.js';

assert.equal(ntfyRetryDelay(1, 0), 2000);
assert.equal(ntfyRetryDelay(9, 0), 512000);
assert.equal(ntfyRetryDelay(20, 0), 512000);
console.log('ntfy-backoff.test.mjs ok');
