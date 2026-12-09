import assert from 'node:assert/strict';
import { mapRequestRow, parseRequestDetail } from '../../src/lib/snapshot-detail.js';

assert.deepEqual(parseRequestDetail('{"command":"ls"}'), { command: 'ls' });
assert.deepEqual(parseRequestDetail('{nope'), { raw: '{nope' });
assert.equal(mapRequestRow({ id: '1', detail: '{"a":1}' }).detail.a, 1);
console.log('snapshot-detail.test.mjs ok');
