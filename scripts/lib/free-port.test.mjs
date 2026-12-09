import assert from 'node:assert/strict';
import { createServer } from 'node:net';
import { freePort } from '../../src/lib/free-port.js';

const port = await freePort();
assert.equal(typeof port, 'number');
assert.ok(port > 0);
const listener = createServer();
await new Promise((resolve, reject) => {
  listener.once('error', reject);
  listener.listen(port, '127.0.0.1', resolve);
});
listener.close();
console.log('free-port.test.mjs ok');
