import assert from 'node:assert/strict';
import { setupReport } from '../../src/lib/setup-report.js';

const missingPhone = setupReport({ ntfyTopic: 'agentbridge-abc', publicUrl: null, localKeySaved: false });
assert.match(missingPhone, /AgentBridge is configured/);
assert.match(missingPhone, /ntfy topic: agentbridge-abc/);
assert.match(missingPhone, /agentbridge remote/);
assert.match(missingPhone, /agentbridge start --show-token/);
assert.doesNotMatch(missingPhone, /Laptop access key saved/);
const withKey = setupReport({ ntfyTopic: 'topic', publicUrl: 'https://host.ts.net', localKeySaved: true });
assert.match(withKey, /Laptop access key saved/);
assert.match(withKey, /Phone dashboard: https:\/\/host\.ts\.net/);
assert.doesNotMatch(withKey, /Phone access is not configured/);
console.log('setup-report.test.mjs ok');
