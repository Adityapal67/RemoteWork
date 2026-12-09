import assert from 'node:assert/strict';
import { reconcilePlan } from '../../src/lib/reconcile.js';

const plan = reconcilePlan(
  [{ id: 's1', state: 'working' }],
  [{ id: 'r1', session_id: 's1' }],
  [{ id: 'r2', session_id: 's1' }]
);
assert.match(plan.disconnect[0].message, /working/);
assert.equal(plan.unavailable[0].id, 'r1');
assert.match(plan.unknown[0].message, /unknown/);
console.log('reconcile.test.mjs ok');
