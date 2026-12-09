import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openSchema } from '../../src/lib/migrate.js';
import { pruneEvents } from '../../src/lib/prune-events.js';

const db = openSchema(new DatabaseSync(join(mkdtempSync(join(tmpdir(), 'ab-prune-')), 's.sqlite')));
const insert = db.prepare('INSERT INTO events(session_id,kind,detail,time) VALUES (?,?,?,?)');
for (let i = 0; i < 12; i++) insert.run('s', 'k', 'd', 't');
pruneEvents(db, 5);
const count = db.prepare('SELECT COUNT(*) AS n FROM events').get().n;
assert.equal(count, 5);
console.log('prune-events.test.mjs ok');
