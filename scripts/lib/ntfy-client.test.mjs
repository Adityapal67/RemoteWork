import assert from 'node:assert/strict';
import { ntfyHeaders } from '../../src/lib/ntfy-client.js';

const headers = ntfyHeaders('Title', 'body', 'https://example/app?request=1');
assert.equal(headers.Title, 'Title');
assert.equal(headers.Priority, 'high');
assert.equal(headers.Click, 'https://example/app?request=1');
assert.match(headers.Actions, /^view, Review in AgentBridge, /);
assert.equal(ntfyHeaders('T', 'b').Actions, undefined);
console.log('ntfy-client.test.mjs ok');
