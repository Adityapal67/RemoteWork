import assert from 'node:assert/strict';
import { parseHttpUrl } from '../../src/lib/parse-http-url.js';

assert.equal(parseHttpUrl('https://phone.example'), 'https://phone.example');
assert.equal(parseHttpUrl('https://phone.example/'), 'https://phone.example');
assert.equal(parseHttpUrl('ftp://x'), '');
assert.equal(parseHttpUrl('https://x\nbad'), '');
assert.equal(parseHttpUrl(''), '');
assert.equal(parseHttpUrl('not a url'), '');
console.log('parse-http-url.test.mjs ok');
