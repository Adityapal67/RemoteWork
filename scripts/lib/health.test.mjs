import assert from 'node:assert/strict';
import { healthPayload } from '../../src/lib/health.js';

const payload = healthPayload({ ntfyConfigured: 'topic', publicUrl: '', activeSessions: 1, maxLiveSessions: 3 });
assert.equal(payload.ok, true);
assert.equal(payload.ntfyConfigured, true);
assert.equal(payload.publicUrl, null);
assert.equal(payload.maxLiveSessions, 3);
console.log('health.test.mjs ok');
