import assert from 'node:assert/strict';
import { clipTerminalText } from '../../src/lib/terminal-text.js';

assert.equal(clipTerminalText('short'), 'short');
assert.equal(clipTerminalText('abcdefghij', 4), 'ghij');
console.log('terminal-text.test.mjs ok');
