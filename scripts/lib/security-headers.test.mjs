import assert from 'node:assert/strict';
import { SECURITY_HEADERS, SECURITY_HEADERS_INLINE } from '../../src/lib/security-headers.js';

assert.equal(SECURITY_HEADERS['X-Frame-Options'], 'DENY');
assert.match(SECURITY_HEADERS['Content-Security-Policy'], /frame-ancestors 'none'/);
assert.doesNotMatch(SECURITY_HEADERS['Content-Security-Policy'], /unsafe-inline/);
assert.match(SECURITY_HEADERS_INLINE['Content-Security-Policy'], /unsafe-inline/);
console.log('security-headers.test.mjs ok');
