import assert from 'node:assert/strict';
import { dashboardClickUrl, ntfyActions } from '../../src/lib/ntfy-click.js';

assert.equal(dashboardClickUrl('https://x.trycloudflare.com', { requestId: 'abc' }), 'https://x.trycloudflare.com/?request=abc');
assert.equal(dashboardClickUrl('https://x.trycloudflare.com/', { terminal: true }), 'https://x.trycloudflare.com/?terminal=1');
assert.equal(dashboardClickUrl(''), null);
const actions = ntfyActions('https://x/?request=abc');
assert.match(actions, /^view,/);
assert.doesNotMatch(actions, /http, Approve/);
console.log('ntfy-click.test.mjs ok');
