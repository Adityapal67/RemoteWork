import assert from 'node:assert/strict';
import { extractTryCloudflareUrl, isTryCloudflareHost, resolvePublicUrl } from '../../src/lib/public-url.js';

assert.equal(isTryCloudflareHost('abc.trycloudflare.com'), true);
assert.equal(resolvePublicUrl({ envUrl: 'https://env.example', savedUrl: 'https://saved.example' }), 'https://env.example');
assert.equal(resolvePublicUrl({ savedUrl: 'https://foo.trycloudflare.com' }), '');
assert.equal(resolvePublicUrl({ savedUrl: 'https://machine.ts.net' }), 'https://machine.ts.net');
assert.equal(extractTryCloudflareUrl('see https://abc-1.trycloudflare.com now'), 'https://abc-1.trycloudflare.com');
console.log('public-url.test.mjs ok');
