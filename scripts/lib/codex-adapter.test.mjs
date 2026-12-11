import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Codex } from '../../src/codex.js';
import { openSchema } from '../../src/lib/migrate.js';

function fakeProc() {
  const proc = new EventEmitter();
  proc.stdin = new PassThrough();
  proc.stdout = new PassThrough();
  proc.stderr = new PassThrough();
  proc.killed = null;
  proc.kill = signal => {
    proc.killed = signal;
    proc.emit('exit', signal === 'SIGKILL' ? 137 : 0);
  };
  proc.stdin.on('data', chunk => {
    for (const line of String(chunk).split('\n').filter(Boolean)) {
      const msg = JSON.parse(line);
      if (!msg.id) continue;
      if (msg.method === 'initialize') proc.stdout.write(JSON.stringify({ id: msg.id, result: {} }) + '\n');
      else if (msg.method === 'thread/start') proc.stdout.write(JSON.stringify({ id: msg.id, result: { thread: { id: 'thr-1' } } }) + '\n');
      else if (msg.method === 'turn/start') proc.stdout.write(JSON.stringify({ id: msg.id, result: {} }) + '\n');
    }
  });
  return proc;
}

const db = openSchema(new DatabaseSync(join(mkdtempSync(join(tmpdir(), 'ab-codex-')), 's.sqlite')));
db.prepare('INSERT INTO sessions(id,cwd,thread_id,state,updated,provider,heartbeat) VALUES (?,?,?,?,?,?,?)')
  .run('sid', '/tmp', null, 'starting', new Date().toISOString(), 'codex', new Date().toISOString());
const live = new Map();
const sessions = new Map();
const events = [];
const host = {
  db,
  live,
  sessions,
  event: (...args) => events.push(args),
  state: (id, value) => db.prepare('UPDATE sessions SET state=? WHERE id=?').run(value, id),
  insertPendingRequest: (id, sid, method) => {
    db.prepare('INSERT INTO requests VALUES (?,?,?,?,?,?)').run(id, sid, method, '{}', 'pending', 't');
  },
  unavailable: id => live.delete(id)
};

let spawned = 0;
const spawnFn = () => { spawned += 1; return fakeProc(); };
const client = new Codex('sid', '/tmp', host, spawnFn);
assert.equal(spawned, 0);
sessions.set('sid', client);
await client.start('do a thing');
assert.equal(spawned, 1);
assert.equal(db.prepare('SELECT thread_id FROM sessions WHERE id=?').get('sid').thread_id, 'thr-1');
client.receive(JSON.stringify({
  id: 99,
  method: 'item/commandExecution/requestApproval',
  params: { command: 'ls' }
}));
assert.equal(live.size, 1);
client.receive(JSON.stringify({ method: 'turn/completed' }));
assert.equal(client.busy, false);
console.log('codex-adapter.test.mjs ok');
