export const SCHEMA_SQL = `PRAGMA journal_mode=WAL;
PRAGMA busy_timeout=5000;
CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, cwd TEXT, thread_id TEXT, state TEXT, updated TEXT);
CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY AUTOINCREMENT, session_id TEXT, kind TEXT, detail TEXT, time TEXT);
CREATE TABLE IF NOT EXISTS requests (id TEXT PRIMARY KEY, session_id TEXT, method TEXT, detail TEXT, state TEXT, time TEXT);
CREATE TABLE IF NOT EXISTS devices (id TEXT PRIMARY KEY, secret_hash TEXT NOT NULL, created TEXT NOT NULL, revoked INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS pairings (code_hash TEXT PRIMARY KEY, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS outbox (id TEXT PRIMARY KEY, request_id TEXT NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, next_try INTEGER NOT NULL, sent INTEGER NOT NULL DEFAULT 0);`;

export const MIGRATIONS = [
  ['sessions', 'provider', "ALTER TABLE sessions ADD COLUMN provider TEXT NOT NULL DEFAULT 'codex'"],
  ['sessions', 'heartbeat', 'ALTER TABLE sessions ADD COLUMN heartbeat TEXT'],
  ['devices', 'last_seen', 'ALTER TABLE devices ADD COLUMN last_seen TEXT'],
  ['devices', 'rotated', 'ALTER TABLE devices ADD COLUMN rotated TEXT']
];
