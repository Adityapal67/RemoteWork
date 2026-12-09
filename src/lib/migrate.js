import { SCHEMA_SQL, MIGRATIONS } from './schema.js';

export function tableColumns(db, table) {
  return new Set(db.prepare(`PRAGMA table_info(${table})`).all().map(column => column.name));
}

export function applyMigrations(db, migrations = MIGRATIONS) {
  for (const [table, column, ddl] of migrations) {
    if (!tableColumns(db, table).has(column)) db.exec(ddl);
  }
}

export function openSchema(db) {
  db.exec(SCHEMA_SQL);
  applyMigrations(db);
  return db;
}
