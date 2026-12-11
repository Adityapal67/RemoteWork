import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { runImmediate } from '../../src/lib/sqlite-tx.js';

const db = new DatabaseSync(':memory:');
db.exec('CREATE TABLE items (id TEXT PRIMARY KEY, n INTEGER)');
runImmediate(db, () => {
  db.prepare('INSERT INTO items VALUES (?, ?)').run('a', 1);
  db.prepare('INSERT INTO items VALUES (?, ?)').run('b', 2);
});
assert.equal(db.prepare('SELECT COUNT(*) AS c FROM items').get().c, 2);
assert.throws(() => runImmediate(db, () => {
  db.prepare('INSERT INTO items VALUES (?, ?)').run('c', 3);
  throw Error('boom');
}), /boom/);
assert.equal(db.prepare('SELECT COUNT(*) AS c FROM items').get().c, 2);
console.log('sqlite-tx.test.mjs ok');
