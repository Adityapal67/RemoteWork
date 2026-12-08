import assert from 'node:assert/strict';
import { shouldPrintLocalToken, startupBanner } from '../../src/lib/show-token.js';

assert.equal(shouldPrintLocalToken({ customized: true, showFlag: true, env: {} }), false);
assert.equal(shouldPrintLocalToken({ customized: false, showFlag: true, env: {} }), true);
assert.equal(shouldPrintLocalToken({ customized: false, showFlag: false, env: { AGENTBRIDGE_SHOW_TOKEN: '1' } }), true);
assert.equal(shouldPrintLocalToken({ customized: false, showFlag: false, env: {} }), false);
const hidden = startupBanner({ url: 'http://127.0.0.1:4317', token: 'secret', customized: false, showToken: false });
assert.doesNotMatch(hidden, /secret/);
assert.match(hidden, /--show-token/);
const shown = startupBanner({ url: 'http://127.0.0.1:4317', token: 'secret', customized: false, showToken: true });
assert.match(shown, /secret/);
console.log('show-token.test.mjs ok');
