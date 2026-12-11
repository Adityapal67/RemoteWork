import assert from 'node:assert/strict';
import { ntfyBaseUrl, ntfyPublishUrl, ntfySubscribeUrl } from '../../src/lib/ntfy-url.js';

assert.equal(ntfyBaseUrl(''), 'https://ntfy.sh');
assert.equal(ntfyPublishUrl('https://ntfy.example', 'topic'), 'https://ntfy.example/topic');
assert.equal(ntfySubscribeUrl('https://ntfy.example:8080', 't'), 'ntfy://ntfy.example:8080/t?display=AgentBridge');
assert.equal(ntfySubscribeUrl('https://ntfy.sh', ''), null);
console.log('ntfy-url.test.mjs ok');
