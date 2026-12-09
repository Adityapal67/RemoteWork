import { parseHttpUrl } from './parse-http-url.js';

export function isTryCloudflareHost(hostname) {
  return /(?:^|\.)trycloudflare\.com$/i.test(hostname || '');
}

export function resolvePublicUrl({ envUrl, savedUrl }) {
  const fromEnv = parseHttpUrl(envUrl || '');
  if (fromEnv) return fromEnv;
  const saved = parseHttpUrl(savedUrl || '');
  if (!saved) return '';
  let hostname = '';
  try { hostname = new URL(saved).hostname; } catch { return ''; }
  return isTryCloudflareHost(hostname) ? '' : saved;
}

export function extractTryCloudflareUrl(text) {
  return /https:\/\/[a-z0-9-]+\.trycloudflare\.com/.exec(String(text || ''))?.[0] || '';
}
