import assert from 'node:assert/strict';
import { assetCacheHeaders, assetEtag } from '../../src/lib/asset-etag.js';

assert.match(assetEtag('body'), /^"[a-f0-9]{16}"$/);
const headers = assetCacheHeaders('css', 'text/css');
assert.equal(headers['Content-Type'], 'text/css');
assert.match(headers['Cache-Control'], /max-age=3600/);
console.log('asset-etag.test.mjs ok');
