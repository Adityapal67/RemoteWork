import assert from 'node:assert/strict';
import { quoteShell } from '../../src/lib/shell-quote.js';

assert.equal(quoteShell("it's"), `'it'\\''s'`);
console.log('shell-quote.test.mjs ok');
