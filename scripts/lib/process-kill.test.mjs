import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { stopChild } from '../../src/lib/process-kill.js';

const child = new EventEmitter();
const signals = [];
child.kill = signal => {
  signals.push(signal);
  if (signal === 'SIGKILL') child.emit('exit', 137);
};
stopChild(child, { termMs: 20 });
assert.deepEqual(signals, ['SIGTERM']);
await new Promise(resolve => setTimeout(resolve, 40));
assert.equal(signals.at(-1), 'SIGKILL');
console.log('process-kill.test.mjs ok');
