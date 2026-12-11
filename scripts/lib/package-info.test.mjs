import assert from 'node:assert/strict';
import { clientInfo, readPackageInfo } from '../../src/lib/package-info.js';

const pkg = readPackageInfo();
assert.equal(pkg.name, 'agentbridge');
assert.match(pkg.version, /^\d+\.\d+\.\d+/);
assert.deepEqual(clientInfo(), { name: 'agentbridge', version: pkg.version });
console.log('package-info.test.mjs ok');
