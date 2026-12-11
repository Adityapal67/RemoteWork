import assert from 'node:assert/strict';
import { validOrigin, expectedOrigin } from '../../src/lib/origin.js';

const local = { socket: { remoteAddress: '127.0.0.1' }, headers: { host: '127.0.0.1:4317', origin: 'http://127.0.0.1:4317' } };
assert.equal(expectedOrigin(local), 'http://127.0.0.1:4317');
assert.equal(validOrigin(local), true);
assert.equal(validOrigin({ ...local, headers: { ...local.headers, origin: 'https://evil.example' } }), false);
const tunnel = { socket: { remoteAddress: '127.0.0.1' }, headers: { host: 'abc.trycloudflare.com', origin: 'https://abc.trycloudflare.com', 'cf-connecting-ip': '1.1.1.1' } };
assert.equal(expectedOrigin(tunnel), 'https://abc.trycloudflare.com');
assert.equal(validOrigin(tunnel), true);
console.log('origin.test.mjs ok');
