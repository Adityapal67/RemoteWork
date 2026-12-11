import assert from 'node:assert/strict';
import { heartbeatLabel, timeAgo } from '../../src/lib/time-ago.js';

const now = Date.parse('2026-12-08T12:00:00Z');
assert.equal(timeAgo('2026-12-08T11:59:55Z', now), 'just now');
assert.equal(timeAgo('2026-12-08T11:59:00Z', now), '1m ago');
assert.equal(heartbeatLabel('2026-12-08T12:00:00Z', now).text, 'Heartbeat just now');
assert.equal(heartbeatLabel('2026-12-08T11:59:00Z', now).stale, true);
console.log('time-ago.test.mjs ok');
