import assert from 'node:assert/strict';
import { localAccess, clientIp, isForwardedRequest } from '../../src/lib/local-access.js';

const loop = { socket: { remoteAddress: '127.0.0.1' }, headers: { host: '127.0.0.1:4317' } };
assert.equal(localAccess(loop), true);
assert.equal(localAccess({ ...loop, headers: { host: '127.0.0.1:4317', 'cf-connecting-ip': '1.2.3.4' } }), false);
assert.equal(localAccess({ ...loop, headers: { host: 'trycloudflare.com' } }), false);
assert.equal(localAccess({ socket: { remoteAddress: '8.8.8.8' }, headers: { host: '127.0.0.1' } }), false);
assert.equal(isForwardedRequest({ 'x-forwarded-for': '1.1.1.1' }), true);
assert.equal(clientIp({ headers: { 'cf-connecting-ip': '203.0.113.9' }, socket: { remoteAddress: '127.0.0.1' } }), '203.0.113.9');
assert.equal(clientIp({ headers: { 'x-forwarded-for': '198.51.100.10, 10.0.0.1' }, socket: {} }), '198.51.100.10');
console.log('local-access.test.mjs ok');
