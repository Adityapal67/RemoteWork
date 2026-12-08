export function healthPayload({ ntfyConfigured, publicUrl, activeSessions, maxLiveSessions, name, version }) {
  return {
    ok: true,
    name: name || 'agentbridge',
    version: version || '0.0.0',
    ntfyConfigured: Boolean(ntfyConfigured),
    publicUrl: publicUrl || null,
    activeSessions,
    maxLiveSessions
  };
}
