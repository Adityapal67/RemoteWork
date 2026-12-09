import assert from 'node:assert/strict';
import { formatDoctorReport } from '../../src/lib/doctor-report.js';

const text = formatDoctorReport({
  platform: 'darwin (Node v22.13.0)',
  ntfyTopic: 'configured',
  publicUrl: 'missing',
  agents: [
    { name: 'codex', state: 'available' },
    { name: 'opencode', state: 'missing' }
  ],
  cloudflared: 'missing',
  cloudflaredHint: 'install cloudflared',
  tailscale: 'available',
  tmux: 'available tmux 3.4',
  note: 'live CLI mirror needs tmux'
});
assert.match(text, /AgentBridge doctor/);
assert.match(text, /Runtime/);
assert.match(text, /Agents/);
assert.match(text, /codex\s+available/);
assert.match(text, /Tunnel/);
assert.match(text, /install cloudflared/);
assert.match(text, /CLI mirror/);
assert.match(text, /Note: live CLI mirror needs tmux/);
console.log('doctor-report.test.mjs ok');
