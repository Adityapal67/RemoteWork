import assert from 'node:assert/strict';
import { loadUiAssets } from '../../src/lib/ui-assets.js';

const assets = loadUiAssets();
assert.match(assets.html, /<title>AgentBridge<\/title>/);
assert.match(assets.css, /:root/);
assert.match(assets.js, /function connectStream/);
assert.match(assets.manifest, /standalone/);
assert.match(assets.icon, /svg/);
console.log('ui-assets.test.mjs ok');
