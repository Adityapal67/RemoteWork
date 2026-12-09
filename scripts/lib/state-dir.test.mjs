import assert from 'node:assert/strict';
import { defaultStateDir, statePaths } from '../../src/lib/state-dir.js';

assert.equal(defaultStateDir({ AGENTBRIDGE_STATE_DIR: '/tmp/ab' }, '/home/me'), '/tmp/ab');
assert.match(defaultStateDir({}, '/home/me'), /\/.agentbridge$/);
assert.equal(statePaths('/tmp/ab').db, '/tmp/ab/state.sqlite');
console.log('state-dir.test.mjs ok');
