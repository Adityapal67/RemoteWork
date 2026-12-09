import { NTFY_RETRY_CAP_MS } from './constants.js';

export function ntfyRetryDelay(attempts, now = Date.now()) {
  const exponent = Math.min(Math.max(attempts, 1), 9);
  return now + Math.min(NTFY_RETRY_CAP_MS, 1000 * 2 ** exponent);
}
