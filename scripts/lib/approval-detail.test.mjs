import assert from 'node:assert/strict';
import { mergeApprovalDetail, isKnownApprovalMethod } from '../../src/lib/approval-detail.js';

const merged = mergeApprovalDetail({ itemId: '1' }, { command: ['ls', '-la'], cwd: '/tmp' });
assert.equal(merged.command, 'ls -la');
assert.equal(merged.cwd, '/tmp');
assert.equal(isKnownApprovalMethod('item/commandExecution/requestApproval'), true);
assert.equal(isKnownApprovalMethod('future/unknown'), false);
console.log('approval-detail.test.mjs ok');
