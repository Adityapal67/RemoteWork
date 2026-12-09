import { DIAGNOSTIC_LIMIT } from './constants.js';

export function clipDiagnostic(text, limit = DIAGNOSTIC_LIMIT) {
  const redacted = String(text || '')
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer ***')
    .replace(/(token|password|secret|authorization)[=:]\s*\S+/gi, '$1=***');
  return redacted.slice(0, limit);
}
