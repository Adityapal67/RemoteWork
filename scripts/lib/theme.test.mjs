import assert from 'node:assert/strict';
import { resolveTheme, themeColor } from '../../src/lib/theme.js';

assert.equal(resolveTheme('system', true), 'light');
assert.equal(resolveTheme('dark', true), 'dark');
assert.equal(resolveTheme('nope', false), 'dark');
assert.equal(themeColor('light'), '#f3f7f9');
console.log('theme.test.mjs ok');
