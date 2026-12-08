import assert from 'node:assert/strict';
import { isRateLimited, pairingAttempt, pruneFailures, recordFailure } from '../../src/lib/pairing-limit.js';

const now = 1_000_000;
assert.deepEqual(pruneFailures([now - 90_000, now - 10_000], now), [now - 10_000]);
assert.equal(isRateLimited(Array(8).fill(now)), true);
assert.equal(isRateLimited(Array(7).fill(now)), false);
const store = new Map();
assert.equal(pairingAttempt(store, '1.1.1.1', now).limited, false);
for (let i = 0; i < 8; i++) recordFailure(store, '1.1.1.1', now + i);
assert.equal(pairingAttempt(store, '1.1.1.1', now + 8).limited, true);
console.log('pairing-limit.test.mjs ok');
