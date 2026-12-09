import assert from 'node:assert/strict';
import { isOpenCodeBusy, isOpenCodeIdle, opencodeReply } from '../../src/lib/opencode-busy.js';

assert.equal(isOpenCodeBusy({ time: { busy: 5, idle: 4 } }), true);
assert.equal(isOpenCodeBusy({ time: { busy: 4, idle: 5 } }), false);
assert.equal(isOpenCodeIdle({ time: { busy: 4, idle: 5 } }), true);
assert.deepEqual(opencodeReply('approve'), { decision: 'once' });
assert.deepEqual(opencodeReply('deny'), { decision: 'reject' });
console.log('opencode-busy.test.mjs ok');
