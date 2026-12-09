import { SSE_REPLAY_LIMIT } from './constants.js';

export function sseReplayPlan({ cursor, minId, maxId, limit = SSE_REPLAY_LIMIT }) {
  const expired = cursor !== null && minId > 0 && cursor < minId - 1;
  if (cursor === null || !Number.isInteger(cursor) || cursor < 0 || expired) {
    return { type: 'reset', cursor: maxId };
  }
  if (cursor < maxId) return { type: 'replay', after: cursor, limit };
  return { type: 'live' };
}

export function parseCursor(raw) {
  if (raw === null || raw === undefined || raw === '') return null;
  const value = Number(raw);
  return Number.isInteger(value) ? value : NaN;
}
