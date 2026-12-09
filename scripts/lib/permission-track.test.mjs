import assert from 'node:assert/strict';
import { rememberNativeRequest } from '../../src/lib/permission-track.js';

const pending = new Map();
const first = rememberNativeRequest(pending, 'n1');
const again = rememberNativeRequest(pending, 'n1');
assert.equal(first.created, true);
assert.equal(again.created, false);
assert.equal(first.id, again.id);
assert.equal(rememberNativeRequest(pending, '').created, false);
console.log('permission-track.test.mjs ok');
