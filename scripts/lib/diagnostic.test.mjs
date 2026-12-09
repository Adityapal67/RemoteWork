import assert from 'node:assert/strict';
import { clipDiagnostic } from '../../src/lib/diagnostic.js';

assert.match(clipDiagnostic('token=supersecret rest'), /token=\*\*\*/);
assert.match(clipDiagnostic('got Bearer abc.def here'), /Bearer \*\*\*/);
assert.equal(clipDiagnostic('x'.repeat(400)).length, 240);
console.log('diagnostic.test.mjs ok');
