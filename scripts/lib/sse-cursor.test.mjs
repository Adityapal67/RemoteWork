import assert from 'node:assert/strict';
import { parseCursor, sseReplayPlan } from '../../src/lib/sse-cursor.js';

assert.equal(parseCursor(null), null);
assert.equal(parseCursor('12'), 12);
assert.equal(sseReplayPlan({ cursor: null, minId: 1, maxId: 9 }).type, 'reset');
assert.equal(sseReplayPlan({ cursor: 0, minId: 5, maxId: 9 }).type, 'reset');
assert.deepEqual(sseReplayPlan({ cursor: 3, minId: 1, maxId: 9 }), { type: 'replay', after: 3, limit: 500 });
assert.equal(sseReplayPlan({ cursor: 9, minId: 1, maxId: 9 }).type, 'live');
console.log('sse-cursor.test.mjs ok');
