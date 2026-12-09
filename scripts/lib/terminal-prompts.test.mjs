import assert from 'node:assert/strict';
import { looksLikePermissionPrompt } from '../../src/lib/terminal-prompts.js';

assert.equal(looksLikePermissionPrompt('Allow once to run this command?', 'codex'), true);
assert.equal(looksLikePermissionPrompt('Do you want to proceed?', 'claude'), true);
assert.equal(looksLikePermissionPrompt('hello world', 'codex'), false);
assert.equal(looksLikePermissionPrompt('[y/N] continue', 'unknown'), true);
console.log('terminal-prompts.test.mjs ok');
