import assert from 'node:assert/strict';
import { clipMessage, agentMessageText } from '../../src/lib/clip-message.js';

assert.equal(clipMessage('hi'), 'hi');
const long = 'a'.repeat(5000) + 'MID' + 'b'.repeat(5000);
const clipped = clipMessage(long, 8000, 4000);
assert.ok(clipped.startsWith('aaaa'));
assert.ok(clipped.endsWith('bbbb'));
assert.match(clipped, /…/);
assert.ok(!clipped.includes('MID'));
assert.equal(agentMessageText({ text: 'Hello world!' }, ''), 'Hello world!');
assert.equal(agentMessageText({ content: [{ text: 'Hi' }, { text: ' there' }] }, 'ignored'), 'Hi there');
assert.equal(agentMessageText({ type: 'agentMessage' }, 'from deltas'), 'from deltas');
console.log('clip-message.test.mjs ok');
