import assert from 'node:assert/strict';
import { sseFrame, ssePing } from '../../src/lib/sse-frame.js';

assert.equal(sseFrame('change', { kind: 'x' }, 3), 'id: 3\nevent: change\ndata: {"kind":"x"}\n\n');
assert.equal(ssePing(), ': ping\n\n');
console.log('sse-frame.test.mjs ok');
