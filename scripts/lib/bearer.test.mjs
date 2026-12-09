import assert from 'node:assert/strict';
import { bearerMatches, bearerToken } from '../../src/lib/bearer.js';

assert.equal(bearerToken('Bearer abc'), 'abc');
assert.equal(bearerMatches('Token abc', 'abc'), false);
assert.equal(bearerMatches('Bearer secret', 'secret'), true);
assert.equal(bearerMatches('Bearer secret', 'other'), false);
console.log('bearer.test.mjs ok');
