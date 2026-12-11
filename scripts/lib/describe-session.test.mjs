import assert from 'node:assert/strict';
import { describeSession, uniqueCandidates } from '../../src/lib/describe-session.js';

assert.deepEqual(describeSession('agentbridge-codex'), { agent: 'codex', label: 'Codex' });
assert.equal(describeSession('s', { session: 's', agent: 'claude', label: 'Claude Code' }).label, 'Claude Code');
assert.deepEqual(uniqueCandidates('a', 'b', 'a', '', null), ['a', 'b']);
console.log('describe-session.test.mjs ok');
