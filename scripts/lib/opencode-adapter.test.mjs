import assert from 'node:assert/strict';
import { OpenCode } from '../../src/opencode.js';

const approvals = [];
const oc = new OpenCode('sid', '/tmp', {
  approval: (...args) => approvals.push(args),
  event() {},
  state() {},
  unavailable() {},
  disconnected() {}
});
oc.trackPermission('p1', { id: 'p1' });
oc.trackPermission('p1', { id: 'p1' });
assert.equal(approvals.length, 1);

oc.nativeId = 'n1';
oc.request = async () => ({ data: { time: { busy: 5, idle: 1 } } });
await assert.rejects(() => oc.followUp('hi'), /busy/);

oc.request = async () => { throw Error('session missing'); };
await assert.rejects(() => oc.followUp('hi'), /session missing/);
console.log('opencode-adapter.test.mjs ok');
