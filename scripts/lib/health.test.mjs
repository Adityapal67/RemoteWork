import assert from 'node:assert/strict';
import { healthPayload } from '../../src/lib/health.js';

const payload = healthPayload({ ntfyConfigured: 'topic', publicUrl: '', activeSessions: 1, maxLiveSessions: 3, name: 'agentbridge', version: '0.4.0' });
assert.equal(payload.ok, true);
assert.equal(payload.name, 'agentbridge');
assert.equal(payload.version, '0.4.0');
assert.equal(payload.ntfyConfigured, true);
assert.equal(payload.publicUrl, null);
assert.equal(payload.maxLiveSessions, 3);
const defaults = healthPayload({ ntfyConfigured: false, publicUrl: null, activeSessions: 0, maxLiveSessions: 3 });
assert.equal(defaults.name, 'agentbridge');
assert.equal(defaults.version, '0.0.0');
console.log('health.test.mjs ok');
