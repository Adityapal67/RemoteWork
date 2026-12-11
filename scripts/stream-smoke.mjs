import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { setTimeout as delay } from 'node:timers/promises';

const dir = mkdtempSync(join(tmpdir(), 'agentbridge-stream-'));
const port = await new Promise((resolve, reject) => {
  const listener = createServer();
  listener.once('error', reject);
  listener.listen(0, '127.0.0.1', () => {
    const freePort = listener.address().port;
    listener.close(() => resolve(freePort));
  });
});
const root = fileURLToPath(new URL('..', import.meta.url));
const base = `http://127.0.0.1:${port}`;
let child = null;

async function start() {
  child = spawn(process.execPath, ['src/server.js'], {
    cwd: root,
    // An empty PATH makes the Codex spawn fail immediately, which produces a real
    // state event and live broadcast without running an agent or spending tokens.
    env: { ...process.env, PATH: process.platform === 'win32' ? '' : '/nonexistent', AGENTBRIDGE_STATE_DIR: dir, AGENTBRIDGE_PORT: String(port) },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  let diagnostics = '';
  child.stderr.on('data', chunk => { diagnostics += chunk.toString(); });
  child.stdout.resume();
  for (let attempt = 0; attempt < 80; attempt++) {
    if (child.exitCode !== null) throw Error(`Server exited early: ${diagnostics}`);
    try { if ((await fetch(base)).status === 200) return; } catch {}
    await delay(100);
  }
  throw Error('Server did not start');
}
async function stop() {
  if (!child) return;
  const exited = new Promise(resolve => child.once('exit', resolve));
  child.kill('SIGTERM');
  await Promise.race([exited, delay(3000)]);
  if (child.exitCode === null) child.kill('SIGKILL');
  child = null;
}
function readFrames(path, token, { maxFrames = 3, timeout = 2500 } = {}) {
  const controller = new AbortController();
  return new Promise(async resolve => {
    const frames = [];
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
      const response = await fetch(base + path, { headers: { Authorization: `Bearer ${token}` }, signal: controller.signal });
      if (!response.ok) { clearTimeout(timer); return resolve({ status: response.status, frames }); }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let boundary;
        while ((boundary = buffer.indexOf('\n\n')) >= 0) {
          const frame = buffer.slice(0, boundary);
          buffer = buffer.slice(boundary + 2);
          const type = /(?:^|\n)event: (.+)/.exec(frame)?.[1];
          if (!type) continue;
          const id = /(?:^|\n)id: (\d+)/.exec(frame)?.[1];
          frames.push({ type, id: id === undefined ? undefined : Number(id) });
          if (frames.length >= maxFrames || type === 'reset' || type === 'beat') {
            controller.abort(); clearTimeout(timer);
            return resolve({ status: response.status, frames });
          }
        }
      }
      clearTimeout(timer);
      resolve({ status: response.status, frames });
    } catch { clearTimeout(timer); resolve({ status: 0, frames }); }
  });
}

try {
  await start();
  const token = readFileSync(join(dir, 'token'), 'utf8').trim();

  const anonymous = await readFrames('/api/events', 'not-the-token');
  assert.equal(anonymous.status, 401, 'anonymous stream rejected');

  const fresh = await readFrames('/api/events', token);
  assert.equal(fresh.status, 200);
  assert.equal(fresh.frames[0]?.type, 'reset', 'fresh stream starts with reset');

  const now = new Date().toISOString();
  {
    const db = new DatabaseSync(join(dir, 'state.sqlite'));
    db.prepare('INSERT INTO sessions(id,cwd,thread_id,state,updated,provider,heartbeat) VALUES (?,?,?,?,?,?,?)')
      .run('s1', '/tmp', null, 'working', now, 'codex', now);
    for (let index = 1; index <= 3; index++) {
      db.prepare('INSERT INTO events(session_id,kind,detail,time) VALUES (?,?,?,?)').run('s1', 'activity', `row ${index}`, now);
    }
    const request = db.prepare('INSERT INTO requests VALUES (?,?,?,?,?,?)');
    request.run('r1', 's1', 'item/commandExecution/requestApproval', '{"command":"echo hi"}', 'pending', now);
    request.run('r2', 's1', 'item/commandExecution/requestApproval', '{"command":"echo bye"}', 'unknown', now);
    request.run('r3', 's1', 'item/commandExecution/requestApproval', '{"command":"echo maybe"}', 'dispatching', now);
    request.run('r-bad', 's1', 'item/commandExecution/requestApproval', 'not-json', 'pending', now);
    db.prepare('INSERT INTO outbox(id,request_id,next_try) VALUES (?,?,?)').run('o1', 'r1', 0);
    db.close();
  }

  const replay = await readFrames('/api/events?cursor=0', token);
  assert.deepEqual(replay.frames.map(frame => frame.id), [1, 2, 3], 'backlog replays in order');
  assert.ok(replay.frames.every(frame => frame.type === 'change'), 'backlog uses change frames');

  const afterCursor = await readFrames('/api/events?cursor=2', token, { maxFrames: 1 });
  assert.equal(afterCursor.frames[0]?.id, 3, 'cursor skips already seen events');

  const snapshot = await (await fetch(`${base}/api/snapshot`, { headers: { Authorization: `Bearer ${token}` } })).json();
  assert.equal(snapshot.cursor, 3, 'snapshot exposes the event cursor');
  assert.equal(typeof snapshot.serverTime, 'string', 'snapshot exposes server time');
  assert.ok(snapshot.sessions.find(session => session.id === 's1')?.heartbeat, 'session exposes heartbeat');
  assert.ok(snapshot.requests.some(request => request.id === 'r1'), 'pending request in snapshot');
  assert.ok(snapshot.requests.some(request => request.id === 'r2' && request.state === 'unknown'), 'unknown request stays visible');
  assert.ok(!snapshot.requests.some(request => request.id === 'r3'), 'in-flight request hidden before reconciliation');
  const bad = snapshot.requests.find(request => request.id === 'r-bad');
  assert.ok(bad, 'corrupt request detail does not fail snapshot');
  assert.equal(bad.detail?.raw, 'not-json');

  const live = readFrames('/api/events?cursor=3', token, { maxFrames: 1, timeout: 4000 });
  await delay(150);
  const created = await fetch(`${base}/api/sessions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, Origin: base, 'Content-Type': 'application/json' },
    body: JSON.stringify({ cwd: dir, prompt: 'smoke', provider: 'codex' })
  });
  assert.equal(created.status, 202, 'session creation accepted');
  const createdBody = await created.json();
  const liveFrames = await live;
  assert.equal(liveFrames.frames[0]?.type, 'change', 'live change broadcast without polling');
  assert.ok(liveFrames.frames[0]?.id >= 4, 'live change carries an event cursor');

  const missingCwd = await fetch(`${base}/api/sessions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, Origin: base, 'Content-Type': 'application/json' },
    body: JSON.stringify({ cwd: '', prompt: 'smoke', provider: 'codex' })
  });
  assert.equal(missingCwd.status, 400, 'empty project path rejected');
  const fileCwd = await fetch(`${base}/api/sessions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, Origin: base, 'Content-Type': 'application/json' },
    body: JSON.stringify({ cwd: join(dir, 'token'), prompt: 'smoke', provider: 'codex' })
  });
  assert.equal(fileCwd.status, 400, 'file path rejected as project folder');
  await delay(400);
  const failedSnap = await (await fetch(`${base}/api/snapshot`, { headers: { Authorization: `Bearer ${token}` } })).json();
  assert.equal(failedSnap.sessions.find(session => session.id === createdBody.id)?.state, 'failed', 'spawn failure remains failed');

  await stop();
  await start();

  {
    const db = new DatabaseSync(join(dir, 'state.sqlite'));
    const session = db.prepare('SELECT state,heartbeat FROM sessions WHERE id=?').get('s1');
    assert.equal(session.state, 'disconnected', 'old session marked disconnected');
    assert.equal(session.heartbeat, null, 'old heartbeat cleared');
    assert.equal(db.prepare('SELECT state FROM requests WHERE id=?').get('r1').state, 'unavailable', 'pending request marked unavailable');
    assert.equal(db.prepare('SELECT state FROM requests WHERE id=?').get('r3').state, 'unknown', 'in-flight request marked unknown');
    assert.equal(db.prepare('SELECT sent FROM outbox WHERE id=?').get('o1').sent, 1, 'stale notification suppressed');
    assert.ok(db.prepare("SELECT COUNT(*) AS count FROM events WHERE kind='reconciled'").get().count >= 1, 'reconciliation recorded');
    db.close();
  }

  const recovered = await (await fetch(`${base}/api/snapshot`, { headers: { Authorization: `Bearer ${token}` } })).json();
  assert.ok(!recovered.requests.some(request => request.state === 'pending'), 'no pending request survives restart');
  assert.ok(recovered.requests.some(request => request.id === 'r3' && request.state === 'unknown'), 'unknown request still visible');

  console.log('Stream smoke passed: SSE replay, cursor, snapshot, heartbeat, and crash reconciliation.');
} finally {
  await stop();
  rmSync(dir, { recursive: true, force: true });
}
