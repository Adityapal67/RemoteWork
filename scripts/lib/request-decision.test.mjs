import assert from 'node:assert/strict';
import { classifyRequestMethod, codexDecisionPayload, decisionState, validateDecision } from '../../src/lib/request-decision.js';

assert.equal(classifyRequestMethod('item/tool/requestUserInput').question, true);
assert.equal(validateDecision({ method: 'item/commandExecution/requestApproval', decision: 'maybe' }).error, 'Invalid decision');
assert.equal(validateDecision({ method: 'future/x', decision: 'approve', unsupported: true }).error, 'Unsupported requests can only be dismissed');
assert.equal(validateDecision({ method: 'item/commandExecution/requestApproval', decision: 'deny' }).ok, true);
assert.equal(decisionState('approve'), 'approved');
assert.deepEqual(codexDecisionPayload(false, 'approve'), { decision: 'accept' });
assert.deepEqual(codexDecisionPayload(true, 'answer', { a: '1' }), { answers: { a: '1' } });
console.log('request-decision.test.mjs ok');
