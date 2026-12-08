import { PAIR_MAX_FAILURES, PAIR_WINDOW_MS } from './constants.js';

export function pruneFailures(times, now = Date.now(), windowMs = PAIR_WINDOW_MS) {
  return (times || []).filter(time => time > now - windowMs);
}

export function isRateLimited(times, max = PAIR_MAX_FAILURES) {
  return (times || []).length >= max;
}

export function recordFailure(store, ip, now = Date.now()) {
  const recent = pruneFailures(store.get(ip) || [], now);
  recent.push(now);
  store.set(ip, recent);
  return recent;
}

export function pairingAttempt(store, ip, now = Date.now()) {
  const recent = pruneFailures(store.get(ip) || [], now);
  store.set(ip, recent);
  return { recent, limited: isRateLimited(recent) };
}
