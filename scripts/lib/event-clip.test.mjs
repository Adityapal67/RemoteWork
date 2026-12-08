import assert from 'node:assert/strict';
import { clipEventDetail } from '../../src/lib/event-clip.js';

assert.equal(clipEventDetail('x'.repeat(600)).length, 500);
assert.equal(clipEventDetail(null), '');
console.log('event-clip.test.mjs ok');
