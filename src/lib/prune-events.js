import { EVENT_RETENTION } from './constants.js';

export function pruneEventsSql() {
  return 'DELETE FROM events WHERE id <= (SELECT MAX(id)-? FROM events)';
}

export function pruneEvents(db, keep = EVENT_RETENTION) {
  db.prepare(pruneEventsSql()).run(keep);
}
