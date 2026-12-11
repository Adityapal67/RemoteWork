import assert from 'node:assert/strict';
import { isAllowedTerminalKey, isPrintableTerminalText } from '../../src/lib/terminal-keys.js';

assert.equal(isAllowedTerminalKey('C-c'), true);
assert.equal(isAllowedTerminalKey('C-x'), false);
assert.equal(isPrintableTerminalText('hello'), true);
assert.equal(isPrintableTerminalText('bad\u0000'), false);
assert.equal(isPrintableTerminalText('x'.repeat(1001)), false);
console.log('terminal-keys.test.mjs ok');
