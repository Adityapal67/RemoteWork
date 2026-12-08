import assert from 'node:assert/strict';
import { isLoopbackHostname, shouldRememberLaptopKey, storageKind } from '../../src/lib/token-store.js';

assert.equal(isLoopbackHostname('127.0.0.1'), true);
assert.equal(shouldRememberLaptopKey(true, '1'), true);
assert.equal(shouldRememberLaptopKey(false, '1'), false);
assert.equal(storageKind(true, '0'), 'session');
assert.equal(storageKind(true, '1'), 'local');
console.log('token-store.test.mjs ok');
