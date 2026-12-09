import assert from 'node:assert/strict';
import { normalizeTab, requestTitle } from '../../src/lib/request-title.js';

assert.equal(requestTitle('item/fileChange/requestApproval'), 'File change approval');
assert.equal(requestTitle('mystery'), 'Unsupported request');
assert.equal(normalizeTab('terminal'), 'terminal');
assert.equal(normalizeTab('nope'), 'inbox');
console.log('request-title.test.mjs ok');
