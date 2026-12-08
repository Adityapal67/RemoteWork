export function shouldPrintLocalToken({ showFlag, env, customized, isTty }) {
  if (customized) return false;
  if (showFlag) return true;
  if (env?.AGENTBRIDGE_SHOW_TOKEN === '1') return true;
  return false;
}

export function startupBanner({ url, token, customized, showToken }) {
  const lines = [`AgentBridge ${url}`];
  if (customized) lines.push('Local key: configured');
  else if (showToken) lines.push(`Token: ${token}`);
  else lines.push('Local key: configured (restart with --show-token to print it)');
  return lines.join('\n');
}
