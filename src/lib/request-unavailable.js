export function markUnavailable(db, id) {
  const record = db.prepare('SELECT session_id, state FROM requests WHERE id=?').get(id);
  if (!record || record.state !== 'pending') return null;
  const updated = db.prepare("UPDATE requests SET state='unavailable' WHERE id=? AND state='pending'").run(id);
  if (!updated.changes) return null;
  return record;
}
