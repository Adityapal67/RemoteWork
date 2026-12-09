export function dashboardClickUrl(publicUrl, { requestId, terminal } = {}) {
  if (!publicUrl) return null;
  const url = new URL(publicUrl.replace(/\/$/, ''));
  if (requestId) url.searchParams.set('request', requestId);
  if (terminal) url.searchParams.set('terminal', '1');
  return url.toString();
}

export function ntfyActions(click) {
  if (!click) return '';
  return `view, Review in AgentBridge, ${click}`;
}
