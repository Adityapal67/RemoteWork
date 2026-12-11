export function setupReport({ ntfyTopic, publicUrl, localKeySaved } = {}) {
  const lines = ['AgentBridge is configured.', ''];
  if (localKeySaved) lines.push('Laptop access key saved. Restart the dashboard to use it.');
  if (ntfyTopic) {
    lines.push(`ntfy topic: ${ntfyTopic}`);
    lines.push('Subscribe to that topic in the ntfy app on your phone.');
  } else {
    lines.push('ntfy topic: missing');
  }
  lines.push('');
  if (publicUrl) lines.push(`Phone dashboard: ${publicUrl}`);
  else {
    lines.push('Phone access is not configured yet.');
    lines.push('  agentbridge remote                              temporary Cloudflare tunnel');
    lines.push('  agentbridge setup https://your-host.ts.net      Tailscale Serve origin');
  }
  lines.push('');
  lines.push('Next: agentbridge start --show-token');
  return lines.join('\n');
}
