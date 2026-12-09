import assert from 'node:assert/strict';
import { sseHeaders } from '../../src/lib/sse-headers.js';

const headers = sseHeaders();
assert.match(headers['Content-Type'], /text\/event-stream/);
assert.equal(headers['X-Accel-Buffering'], 'no');
assert.doesNotMatch(headers['Content-Security-Policy'], /unsafe-inline/);
console.log('sse-headers.test.mjs ok');
