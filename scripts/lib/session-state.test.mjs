import assert from 'node:assert/strict';
import { isBusySessionState, shouldIgnoreDisconnect, stateChip } from '../../src/lib/session-state.js';

assert.equal(isBusySessionState('working'), true);
assert.equal(shouldIgnoreDisconnect('failed', 'disconnected'), true);
assert.equal(stateChip('approval').tone, 'warn');
console.log('session-state.test.mjs ok');
