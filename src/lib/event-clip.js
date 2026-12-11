import { EVENT_DETAIL_LIMIT } from './constants.js';

export function clipEventDetail(detail, limit = EVENT_DETAIL_LIMIT) {
  return String(detail ?? '').slice(0, limit);
}
