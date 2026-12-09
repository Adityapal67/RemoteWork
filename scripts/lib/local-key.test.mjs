import assert from 'node:assert/strict';
import { validateLocalKey } from '../../src/lib/local-key.js';

assert.equal(validateLocalKey('short'), 'Use at least 20 printable characters with no leading or trailing spaces');
assert.equal(validateLocalKey('  ' + 'x'.repeat(20)), 'Use at least 20 printable characters with no leading or trailing spaces');
assert.equal(validateLocalKey('x'.repeat(10) + '\x07' + 'x'.repeat(10)), 'Use printable ASCII characters only');
assert.equal(validateLocalKey('x'.repeat(24)), '');
console.log('local-key.test.mjs ok');
