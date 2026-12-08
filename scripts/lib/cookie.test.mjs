import assert from 'node:assert/strict';
import { deviceCookieHeader, parseAuthCookie, shouldRotateDevice, DEVICE_COOKIE_MAX_AGE } from '../../src/lib/cookie.js';

assert.equal(DEVICE_COOKIE_MAX_AGE, 604800);
const secure = deviceCookieHeader('deadbeef', { secure: true });
assert.match(secure, /HttpOnly/);
assert.match(secure, /SameSite=Strict/);
assert.match(secure, /Secure/);
assert.match(secure, /Max-Age=604800/);
const local = deviceCookieHeader('deadbeef', { secure: false });
assert.doesNotMatch(local, /Secure/);
assert.equal(parseAuthCookie('foo=1; agentbridge=abc123; x=2'), 'abc123');
assert.equal(shouldRotateDevice(new Date(Date.now() - 2 * 86400000).toISOString()), true);
assert.equal(shouldRotateDevice(new Date().toISOString()), false);
console.log('cookie.test.mjs ok');
