export function healthPayload({ ntfyConfigured, publicUrl, activeSessions, maxLiveSessions }) {
  return {
    ok: true,
    ntfyConfigured: Boolean(ntfyConfigured),
    publicUrl: publicUrl || null,
    activeSessions,
    maxLiveSessions
  };
}
