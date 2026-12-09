function row(label, value) {
  return `  ${String(label).padEnd(12)} ${value}`;
}

export function formatDoctorReport(report = {}) {
  const lines = ['AgentBridge doctor', ''];
  lines.push('Runtime');
  lines.push(row('platform', report.platform || 'unknown'));
  lines.push(row('ntfy topic', report.ntfyTopic || 'missing'));
  lines.push(row('phone URL', report.publicUrl || 'missing'));
  lines.push('');
  lines.push('Agents');
  for (const agent of report.agents || []) {
    lines.push(row(agent.name, agent.state));
  }
  lines.push('');
  lines.push('Tunnel');
  lines.push(row('cloudflared', report.cloudflared || 'missing'));
  if (report.cloudflaredVersion) lines.push(row('', report.cloudflaredVersion));
  if (report.cloudflaredHint) lines.push(`  ${report.cloudflaredHint}`);
  lines.push(row('Tailscale', report.tailscale || 'not installed here (optional)'));
  lines.push('');
  lines.push('CLI mirror');
  lines.push(row('tmux', report.tmux || 'missing'));
  if (report.note) {
    lines.push('');
    lines.push(`Note: ${report.note}`);
  }
  return lines.join('\n');
}
