import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openSchema } from '../../src/lib/migrate.js';
import { markUnavailable } from '../../src/lib/request-unavailable.js';

const db = openSchema(new DatabaseSync(join(mkdtempSync(join(tmpdir(), 'ab-unavail-')), 's.sqlite')));
db.prepare('INSERT INTO requests VALUES (?,?,?,?,?,?)').run('r1', 's1', 'm', '{}', 'pending', 't');
db.prepare('INSERT INTO requests VALUES (?,?,?,?,?,?)').run('r2', 's1', 'm', '{}', 'dispatching', 't');
assert.equal(markUnavailable(db, 'r1').session_id, 's1');
assert.equal(markUnavailable(db, 'r1'), null);
assert.equal(markUnavailable(db, 'r2'), null);
assert.equal(db.prepare('SELECT state FROM requests WHERE id=?').get('r2').state, 'dispatching');
console.log('request-unavailable.test.mjs ok');
