import assert from 'node:assert/strict';
import { commandExists, platformName } from '../../src/platform.js';

assert.equal(commandExists('definitely-not-a-binary-agentbridge-xyz'), false);
assert.equal(typeof platformName(), 'string');
console.log('platform.test.mjs ok');
