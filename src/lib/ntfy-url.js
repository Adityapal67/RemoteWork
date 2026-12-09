import { parseHttpUrl } from './parse-http-url.js';
import { DEFAULT_NTFY_URL } from './constants.js';

export function ntfyBaseUrl(value) {
  return parseHttpUrl(value || '') || DEFAULT_NTFY_URL;
}

export function ntfyPublishUrl(base, topic) {
  const root = ntfyBaseUrl(base);
  return `${root}/${encodeURIComponent(topic)}`;
}

export function ntfySubscribeUrl(base, topic) {
  if (!topic) return null;
  const url = new URL(ntfyBaseUrl(base));
  const host = url.host;
  return `ntfy://${host}/${encodeURIComponent(topic)}?display=AgentBridge`;
}
