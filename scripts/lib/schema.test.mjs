import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SCHEMA_SQL } from '../../src/lib/schema.js';
import { openSchema, tableColumns } from '../../src/lib/migrate.js';

const db = openSchema(new DatabaseSync(join(mkdtempSync(join(tmpdir(), 'ab-schema-')), 's.sqlite')));
assert.match(SCHEMA_SQL, /CREATE TABLE IF NOT EXISTS sessions/);
assert.equal(tableColumns(db, 'devices').has('rotated'), true);
assert.equal(tableColumns(db, 'sessions').has('heartbeat'), true);
db.exec(SCHEMA_SQL);
console.log('schema.test.mjs ok');
