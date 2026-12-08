export function shouldPrintLocalToken({ showFlag, env, customized, isTty }) {
  if (customized) return false;
  if (showFlag) return true;
  if (env?.AGENTBRIDGE_SHOW_TOKEN === '1') return true;
  return false;
}

export function startupBanner({ url, token, customized, showToken, version }) {
  const heading = version ? `AgentBridge ${version}` : 'AgentBridge';
  const lines = [heading, `Dashboard  ${url}`];
  if (customized) lines.push('Local key  configured');
  else if (showToken) {
    lines.push(`Local key  ${token}`);
    lines.push('Keep this key private. Paste it only in a browser on this computer.');
  } else {
    lines.push('Local key  configured (start with --show-token to print it)');
  }
  lines.push('');
  lines.push('Next:');
  lines.push('  Open the dashboard URL and paste the laptop key.');
  lines.push('  Start a Codex or OpenCode task from Sessions.');
  lines.push('  Phone: agentbridge remote   or   agentbridge setup https://your-tailnet.ts.net');
  return lines.join('\n');
}
