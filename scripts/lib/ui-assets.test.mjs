import assert from 'node:assert/strict';
import { loadUiAssets } from '../../src/lib/ui-assets.js';

const assets = loadUiAssets();
assert.match(assets.html, /<title>AgentBridge<\/title>/);
assert.match(assets.css, /:root/);
assert.match(assets.js, /function connectStream/);
console.log('ui-assets.test.mjs ok');
