import { randomUUID } from 'node:crypto';

export function rememberNativeRequest(pending, nativeId) {
  if (!nativeId) return { id: '', created: false };
  if (pending.has(nativeId)) return { id: pending.get(nativeId), created: false };
  const id = randomUUID();
  pending.set(nativeId, id);
  return { id, created: true };
}
