import assert from 'node:assert/strict';
import { isTerminalPath, matchUuidAction } from '../../src/lib/route.js';

assert.equal(matchUuidAction('/api/sessions/11111111-1111-1111-1111-111111111111/stop', '/api/sessions', 'stop')[1], '11111111-1111-1111-1111-111111111111');
assert.equal(isTerminalPath('/api/codex-cli/key', '/key'), true);
assert.equal(isTerminalPath('/api/sessions'), false);
console.log('route.test.mjs ok');
