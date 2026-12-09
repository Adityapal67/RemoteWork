import assert from 'node:assert/strict';
import { CLI_AGENTS, CLI_LABELS } from '../../src/lib/cli-labels.js';

assert.equal(CLI_LABELS.claude, 'Claude Code');
assert.equal(CLI_AGENTS.codex.command, 'codex');
assert.equal(Object.keys(CLI_AGENTS).length, 7);
console.log('cli-labels.test.mjs ok');
