import assert from 'node:assert/strict';
import { isLoopbackHostname, readStoredLaptopToken, shouldRememberLaptopKey, storageKind } from '../../src/lib/token-store.js';

assert.equal(isLoopbackHostname('127.0.0.1'), true);
assert.equal(shouldRememberLaptopKey(true, '1'), true);
assert.equal(shouldRememberLaptopKey(false, '1'), false);
assert.equal(storageKind(true, '0'), 'session');
assert.equal(storageKind(true, '1'), 'local');
assert.equal(readStoredLaptopToken({ isLoopback: true, rememberFlag: '0', localToken: 'keep', sessionToken: 'temp' }), 'temp');
assert.equal(readStoredLaptopToken({ isLoopback: true, rememberFlag: '1', localToken: 'keep', sessionToken: 'temp' }), 'keep');
assert.equal(readStoredLaptopToken({ isLoopback: false, rememberFlag: '1', localToken: 'keep', sessionToken: 'temp' }), 'temp');
console.log('token-store.test.mjs ok');
