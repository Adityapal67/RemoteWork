import { PAIR_MAP_MAX, PAIR_MAX_FAILURES, PAIR_WINDOW_MS } from './constants.js';

export function pruneStore(store, now = Date.now(), maxKeys = PAIR_MAP_MAX) {
  for (const [ip, times] of store) {
    const recent = pruneFailures(times, now);
    if (!recent.length) store.delete(ip);
    else store.set(ip, recent);
  }
  while (store.size > maxKeys) {
    const first = store.keys().next().value;
    store.delete(first);
  }
  return store;
}

export function pruneFailures(times, now = Date.now(), windowMs = PAIR_WINDOW_MS) {
  return (times || []).filter(time => time > now - windowMs);
}

export function isRateLimited(times, max = PAIR_MAX_FAILURES) {
  return (times || []).length >= max;
}

export function recordFailure(store, ip, now = Date.now()) {
  const recent = pruneFailures(store.get(ip) || [], now);
  recent.push(now);
  if (recent.length) store.set(ip, recent);
  else store.delete(ip);
  pruneStore(store, now);
  return recent;
}

export function pairingAttempt(store, ip, now = Date.now()) {
  const recent = pruneFailures(store.get(ip) || [], now);
  if (recent.length) store.set(ip, recent);
  else store.delete(ip);
  pruneStore(store, now);
  return { recent, limited: isRateLimited(recent) };
}
