export function timeAgo(iso, now = Date.now(), clockSkew = 0) {
  const time = Date.parse(iso || '');
  if (Number.isNaN(time)) return '';
  const seconds = Math.max(0, Math.round((now - clockSkew - time) / 1000));
  if (seconds < 10) return 'just now';
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return new Date(time).toLocaleDateString();
}

export function heartbeatLabel(iso, now = Date.now(), clockSkew = 0, staleAfter = 25000) {
  const time = Date.parse(iso || '');
  if (!iso || Number.isNaN(time)) return { text: 'Waiting for heartbeat', stale: false };
  const age = Math.max(0, now - clockSkew - time);
  const text = age < 2500 ? 'Heartbeat just now' : `Heartbeat ${Math.round(age / 1000)}s ago`;
  return { text, stale: age > staleAfter, age };
}
