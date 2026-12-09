import assert from 'node:assert/strict';
import { hash } from '../../src/lib/hash.js';

assert.equal(hash('abc'), hash('abc'));
assert.notEqual(hash('abc'), hash('abd'));
assert.equal(hash('abc').length, 64);
assert.match(hash('abc'), /^[a-f0-9]+$/);
console.log('hash.test.mjs ok');
