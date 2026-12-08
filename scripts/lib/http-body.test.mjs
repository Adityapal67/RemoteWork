import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { readJsonBody } from '../../src/lib/http-body.js';

async function body(text) {
  return readJsonBody(Readable.from([text]));
}

assert.deepEqual(await body('{"a":1}'), { a: 1 });
await assert.rejects(() => body(''), /JSON body required/);
await assert.rejects(() => readJsonBody(Readable.from(['x'.repeat(20000)]), 16), /Body too large/);
console.log('http-body.test.mjs ok');
