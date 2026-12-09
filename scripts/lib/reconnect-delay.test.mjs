import assert from 'node:assert/strict';
import { nextReconnectDelay } from '../../src/lib/reconnect-delay.js';

assert.equal(nextReconnectDelay(1000), 1700);
assert.equal(nextReconnectDelay(12000), 15000);
console.log('reconnect-delay.test.mjs ok');
