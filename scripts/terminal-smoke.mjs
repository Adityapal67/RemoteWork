import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';

const hasTmux = spawnSync('tmux', ['-V'], { stdio: 'ignore' }).status === 0;
if (!hasTmux) {
  console.log('CLI mirror smoke skipped: tmux is not installed.');
  process.exit(0);
}

const session = `agentbridge-smoke-${process.pid}`;
const root = fileURLToPath(new URL('..', import.meta.url));
const dir = mkdtempSync(join(tmpdir(), 'agentbridge-terminal-'));
const port = await new Promise((resolve, reject) => {
  const listener = createServer();
  listener.once('error', reject);
  listener.listen(0, '127.0.0.1', () => {
    const freePort = listener.address().port;
    listener.close(() => resolve(freePort));
  });
});
const base = `http://127.0.0.1:${port}`;
const server = spawn(process.execPath, ['src/server.js'], {
  cwd: root,
  env: { ...process.env, AGENTBRIDGE_STATE_DIR: dir, AGENTBRIDGE_PORT: String(port) },
  stdio: ['ignore', 'ignore', 'pipe']
});
server.stderr.resume();

try {
  const dryRun = spawnSync(process.execPath, ['src/cli-terminal.js', '--dry-run', 'claude', '/tmp'], { cwd: root, encoding: 'utf8' });
  assert.equal(dryRun.status, 0, dryRun.stderr);
  const resolved = JSON.parse(dryRun.stdout);
  assert.equal(resolved.agent, 'claude');
  assert.equal(resolved.label, 'Claude Code');
  assert.equal(resolved.session, 'agentbridge-claude');

  for (let attempt = 0; attempt < 80; attempt++) {
    try { if ((await fetch(base)).status === 200) break; } catch {}
    await delay(100);
  }
  const token = readFileSync(join(dir, 'token'), 'utf8').trim();

  const fake = join(dir, 'fake-agent.sh');
  writeFileSync(fake, "#!/bin/sh\nprintf 'Do you want to proceed?\\n'\nprintf '\\342\\235\\257 1. Yes\\n'\nprintf ' 2. No\\n'\nsleep 120\n");
  spawnSync('chmod', ['+x', fake]);
  writeFileSync(join(dir, 'cli.json'), JSON.stringify({ agent: 'claude', label: 'Claude Code', session, cwd: '/tmp' }));
  const created = spawnSync('tmux', ['new-session', '-d', '-s', session, '-c', '/tmp', fake], { stdio: 'inherit' });
  assert.equal(created.status, 0, 'fake tmux session started');
  await delay(700);

  const headers = { Authorization: `Bearer ${token}`, Origin: base, 'Content-Type': 'application/json' };
  const view = await (await fetch(`${base}/api/terminal`, { headers })).json();
  assert.equal(view.available, true, 'terminal detected');
  assert.equal(view.agent, 'claude');
  assert.equal(view.label, 'Claude Code');
  assert.equal(view.session, session);
  assert.match(view.text, /Do you want to proceed\?/);
  assert.match(view.text, /1\. Yes/);

  const key = await fetch(`${base}/api/terminal/key`, { method: 'POST', headers, body: JSON.stringify({ key: '2' }) });
  assert.equal(key.status, 200, 'digit key accepted');
  const input = await fetch(`${base}/api/terminal/input`, { method: 'POST', headers, body: JSON.stringify({ text: 'hello' }) });
  assert.equal(input.status, 200, 'text input accepted');
  const alias = await (await fetch(`${base}/api/codex-cli`, { headers })).json();
  assert.equal(alias.session, session, 'legacy endpoint resolves the active session');
  const interrupt = await fetch(`${base}/api/terminal/key`, { method: 'POST', headers, body: JSON.stringify({ key: 'C-c' }) });
  assert.equal(interrupt.status, 200, 'Ctrl-C accepted');
  const badKey = await fetch(`${base}/api/terminal/key`, { method: 'POST', headers, body: JSON.stringify({ key: 'C-x' }) });
  assert.equal(badKey.status, 400, 'unknown key rejected');

  console.log('CLI mirror smoke passed: launcher resolution, agent detection, capture, keys, and text input.');
} finally {
  spawnSync('tmux', ['kill-session', '-t', session], { stdio: 'ignore' });
  server.kill('SIGTERM');
  await Promise.race([new Promise(resolve => server.once('exit', resolve)), delay(3000)]);
  if (server.exitCode === null) server.kill('SIGKILL');
  rmSync(dir, { recursive: true, force: true });
}
