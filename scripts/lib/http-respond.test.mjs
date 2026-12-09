import assert from 'node:assert/strict';
import { jsonHeaders } from '../../src/lib/http-respond.js';

const headers = jsonHeaders({ 'X-Test': '1' });
assert.equal(headers['Content-Type'], 'application/json');
assert.equal(headers['Cache-Control'], 'no-store');
assert.equal(headers['X-Test'], '1');
assert.doesNotMatch(headers['Content-Security-Policy'], /unsafe-inline/);
console.log('http-respond.test.mjs ok');
