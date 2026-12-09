import assert from 'node:assert/strict';
import { httpOrigin } from '../../src/lib/parse-http-url.js';

assert.equal(httpOrigin('https://machine.ts.net/path'), 'https://machine.ts.net');
assert.equal(httpOrigin('ftp://x'), '');
console.log('http-origin.test.mjs ok');
