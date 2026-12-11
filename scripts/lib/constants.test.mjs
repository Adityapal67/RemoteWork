import assert from 'node:assert/strict';
import { DEFAULT_PORT, MAX_LIVE_SESSIONS, PAIR_MAX_FAILURES, RPC_TIMEOUT_MS } from '../../src/lib/constants.js';

assert.equal(DEFAULT_PORT, 4317);
assert.equal(MAX_LIVE_SESSIONS, 3);
assert.equal(PAIR_MAX_FAILURES, 8);
assert.equal(RPC_TIMEOUT_MS, 30000);
console.log('constants.test.mjs ok');
