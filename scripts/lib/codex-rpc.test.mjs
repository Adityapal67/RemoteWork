import assert from 'node:assert/strict';
import { classifyCodexMessage, isAgentMessageItem, parseCodexLine } from '../../src/lib/codex-rpc.js';

assert.equal(parseCodexLine('not json'), null);
assert.equal(classifyCodexMessage({ id: 1, result: {} }).kind, 'rpc-result');
assert.equal(classifyCodexMessage({ id: 2, method: 'item/commandExecution/requestApproval', params: {} }).kind, 'rpc-request');
assert.equal(classifyCodexMessage({ method: 'turn/completed' }).kind, 'turn-completed');
assert.equal(classifyCodexMessage({ method: 'item/agentMessage/delta', params: { delta: 'hi' } }).delta, 'hi');
assert.equal(isAgentMessageItem({ type: 'agent_message' }), true);
console.log('codex-rpc.test.mjs ok');
