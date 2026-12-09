export function formatChange(change) {
  if (typeof change === 'string') return change;
  const path = change.path || change.file || change.filename || change.to || 'file';
  const kind = change.kind || change.type || change.status || 'change';
  const diff = change.diff || change.patch || change.content || change.unifiedDiff || '';
  return `${kind} ${path}${diff ? `\n${diff}` : ''}`;
}

export function formatApprovalBody(details = {}) {
  const command = Array.isArray(details.command) ? details.command.join(' ') : details.command;
  const changes = details.changes || details.item?.changes || details.item?.files;
  const parts = [];
  if (command) parts.push(String(command));
  if (Array.isArray(changes) && changes.length) parts.push(changes.map(formatChange).join('\n\n'));
  else if (typeof changes === 'string' && changes) parts.push(changes);
  const grant = details.grantRoot || details.grant_root;
  if (grant) parts.push(`Write root: ${grant}`);
  const complete = Boolean(command || (Array.isArray(changes) && changes.length) || typeof changes === 'string');
  return { text: parts.length ? parts.join('\n\n') : JSON.stringify(details, null, 2), complete };
}
