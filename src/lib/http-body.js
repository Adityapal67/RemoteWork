import { MAX_BODY_BYTES } from './constants.js';

export async function readJsonBody(req, maxBytes = MAX_BODY_BYTES) {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > maxBytes) throw Error('Body too large');
  }
  if (!raw) throw Error('JSON body required');
  return JSON.parse(raw);
}
