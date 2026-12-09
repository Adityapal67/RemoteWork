import assert from 'node:assert/strict';
import { openCodeAuthHeader, parseOpenCodePassword, parseSseDataLine } from '../../src/lib/opencode-auth.js';

assert.equal(parseOpenCodePassword('server password hunter2'), 'hunter2');
assert.equal(parseOpenCodePassword('ready'), '');
assert.match(openCodeAuthHeader('pw'), /^Basic /);
assert.deepEqual(parseSseDataLine('event: x\ndata: {"a":1}'), { a: 1 });
assert.equal(parseSseDataLine('event: ping'), null);
console.log('opencode-auth.test.mjs ok');
