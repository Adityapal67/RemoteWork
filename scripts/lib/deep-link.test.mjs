import assert from 'node:assert/strict';
import { pairingHash, parseDeepLink } from '../../src/lib/deep-link.js';

assert.deepEqual(parseDeepLink('?request=abc&terminal=1'), { requestId: 'abc', terminal: true });
assert.deepEqual(parseDeepLink(''), { requestId: '', terminal: false });
assert.equal(pairingHash('deadbeef'), '#pair=deadbeef');
console.log('deep-link.test.mjs ok');
