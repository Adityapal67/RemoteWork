import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openSchema } from '../../src/lib/migrate.js';

const db = openSchema(new DatabaseSync(join(mkdtempSync(join(tmpdir(), 'ab-race-')), 's.sqlite')));
db.prepare('INSERT INTO requests VALUES (?,?,?,?,?,?)').run('r1', 's1', 'item/commandExecution/requestApproval', '{}', 'pending', 't');
const first = db.prepare("UPDATE requests SET state='dispatching' WHERE id=? AND state='pending'").run('r1');
const second = db.prepare("UPDATE requests SET state='dispatching' WHERE id=? AND state='pending'").run('r1');
assert.equal(first.changes, 1);
assert.equal(second.changes, 0);
console.log('decision-race.test.mjs ok');
