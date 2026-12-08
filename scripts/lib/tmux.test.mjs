import assert from 'node:assert/strict';
import { isUnsafeSessionName, isValidSessionName, parseTmuxSessions } from '../../src/lib/tmux.js';

assert.deepEqual(parseTmuxSessions('a\nb\n'), ['a', 'b']);
assert.equal(isUnsafeSessionName('-evil'), true);
assert.equal(isUnsafeSessionName('agentbridge-codex'), false);
assert.equal(isValidSessionName('agentbridge-codex'), true);
assert.equal(isValidSessionName('bad name'), false);
console.log('tmux.test.mjs ok');
