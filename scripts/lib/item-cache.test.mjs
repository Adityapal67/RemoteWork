import assert from 'node:assert/strict';
import { rememberItem } from '../../src/lib/item-cache.js';

const map = new Map();
rememberItem(map, { id: 'a', type: 'command' });
rememberItem(map, {});
assert.equal(map.get('a').type, 'command');
for (let i = 0; i < 120; i++) rememberItem(map, { id: String(i) }, 3);
assert.equal(map.size, 3);
console.log('item-cache.test.mjs ok');
