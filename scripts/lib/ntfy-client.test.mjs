import assert from 'node:assert/strict';
import { ntfyHeaders } from '../../src/lib/ntfy-client.js';
import { ntfyPublishUrl } from '../../src/lib/ntfy-url.js';

const headers = ntfyHeaders('Title', 'body', 'https://example/app?request=1');
assert.equal(headers.Title, 'Title');
assert.equal(headers.Priority, 'high');
assert.equal(headers.Click, 'https://example/app?request=1');
assert.match(headers.Actions, /^view, Review in AgentBridge, /);
assert.equal(ntfyHeaders('T', 'b').Actions, undefined);
assert.equal(ntfyPublishUrl('http://127.0.0.1:2586', 't'), 'http://127.0.0.1:2586/t');
console.log('ntfy-client.test.mjs ok');
