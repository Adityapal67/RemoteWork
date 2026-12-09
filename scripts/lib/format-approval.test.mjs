import assert from 'node:assert/strict';
import { formatApprovalBody, formatChange } from '../../src/lib/format-approval.js';

assert.equal(formatChange({ kind: 'edit', path: 'a.js', diff: '+x' }), 'edit a.js\n+x');
const body = formatApprovalBody({ command: ['ls', '-la'], changes: [{ path: 'a.js', kind: 'edit' }] });
assert.match(body.text, /ls -la/);
assert.equal(body.complete, true);
console.log('format-approval.test.mjs ok');
