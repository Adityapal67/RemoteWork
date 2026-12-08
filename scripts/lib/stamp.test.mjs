import assert from 'node:assert/strict';
import { stamp } from '../../src/lib/stamp.js';

const iso = stamp(new Date('2026-12-08T12:00:00.000Z'));
assert.equal(iso, '2026-12-08T12:00:00.000Z');
assert.match(stamp(), /^\d{4}-\d{2}-\d{2}T/);
console.log('stamp.test.mjs ok');
