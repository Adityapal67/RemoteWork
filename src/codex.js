import spawn from 'cross-spawn';
import { randomUUID } from 'node:crypto';
import readline from 'node:readline';
import { clipMessage, agentMessageText } from './lib/clip-message.js';
import { mergeApprovalDetail, isKnownApprovalMethod } from './lib/approval-detail.js';
import { classifyCodexMessage, isAgentMessageItem, parseCodexLine } from './lib/codex-rpc.js';
import { rememberItem } from './lib/item-cache.js';
import { clientInfo } from './lib/package-info.js';
import { isBusySessionState } from './lib/session-state.js';
import { MESSAGE_CLIP_LIMIT, RPC_TIMEOUT_MS } from './lib/constants.js';
import { stopChild } from './lib/process-kill.js';
import { clipDiagnostic } from './lib/diagnostic.js';

export class Codex {
  constructor(sid, cwd, host, spawnFn = spawn) {
    this.sid = sid;
    this.cwd = cwd;
    this.host = host;
    this.spawnFn = spawnFn;
    this.next = 1;
    this.pending = new Map();
    this.items = new Map();
    this.busy = false;
    this.lastMessage = '';
    this.proc = null;
  }

  attachProcess() {
    if (this.proc) return this.proc;
    const proc = this.spawnFn('codex', ['app-server'], { cwd: this.cwd, stdio: ['pipe', 'pipe', 'pipe'] });
    this.proc = proc;
    readline.createInterface({ input: proc.stdout }).on('line', line => this.receive(line));
    proc.stderr.on('data', data => this.host.event(this.sid, 'diagnostic', clipDiagnostic(data.toString())));
    proc.on('error', err => {
      this.host.sessions.delete(this.sid);
      this.host.db.prepare('UPDATE sessions SET heartbeat=NULL WHERE id=?').run(this.sid);
      this.host.state(this.sid, 'failed', err.message);
    });
    proc.on('exit', code => {
      this.busy = false;
      this.proc = null;
      for (const [id, pending] of this.host.live) if (pending.client === this) this.host.unavailable(id);
      for (const pending of this.pending.values()) pending.reject(Error('Codex exited'));
      this.pending.clear();
      this.host.sessions.delete(this.sid);
      this.host.state(this.sid, 'disconnected', `Codex exited (${code})`);
    });
    return proc;
  }

  send(msg) {
    this.proc.stdin.write(JSON.stringify(msg) + '\n');
  }

  call(method, params) {
    const id = this.next++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        if (!this.pending.has(id)) return;
        this.pending.delete(id);
        reject(Error(`${method} timed out`));
      }, RPC_TIMEOUT_MS);
      this.pending.set(id, {
        resolve: value => { clearTimeout(timer); resolve(value); },
        reject: error => { clearTimeout(timer); reject(error); }
      });
      try { this.send({ id, method, params }); }
      catch (error) { clearTimeout(timer); this.pending.delete(id); reject(error); }
    });
  }

  stop() {
    this.busy = false;
    stopChild(this.proc);
  }

  async start(prompt) {
    this.attachProcess();
    try {
      await this.call('initialize', { clientInfo: clientInfo(), capabilities: { experimentalApi: true } });
      this.send({ method: 'initialized' });
      const result = await this.call('thread/start', { cwd: this.cwd });
      const threadId = result.thread?.id;
      if (!threadId) throw Error('No Codex thread ID');
      this.host.db.prepare('UPDATE sessions SET thread_id=? WHERE id=?').run(threadId, this.sid);
      this.host.state(this.sid, 'working', 'Thread started');
      this.busy = true;
      await this.call('turn/start', { threadId, input: [{ type: 'text', text: prompt }] });
    } catch (error) {
      this.busy = false;
      this.stop();
      this.host.sessions.delete(this.sid);
      throw error;
    }
  }

  async followUp(prompt) {
    if (this.busy) throw Error('Session is busy or unavailable');
    const session = this.host.db.prepare('SELECT thread_id,state FROM sessions WHERE id=?').get(this.sid);
    if (!session?.thread_id || isBusySessionState(session.state)) throw Error('Session is busy or unavailable');
    this.busy = true;
    try {
      this.host.state(this.sid, 'working', 'Follow-up submitted');
      await this.call('turn/start', { threadId: session.thread_id, input: [{ type: 'text', text: prompt }] });
    } catch (error) {
      this.busy = false;
      throw error;
    }
  }

  receive(line) {
    const msg = parseCodexLine(line);
    if (!msg) return;
    const classified = classifyCodexMessage(msg);
    if (classified.kind === 'rpc-result') {
      const pending = this.pending.get(classified.id);
      if (!pending) return;
      this.pending.delete(classified.id);
      classified.error ? pending.reject(Error(classified.error.message || 'RPC error')) : pending.resolve(classified.result);
      return;
    }
    if (classified.kind === 'rpc-request') {
      const known = isKnownApprovalMethod(classified.method);
      const itemId = classified.params.itemId || classified.params.item_id;
      const item = itemId ? this.items.get(itemId) : null;
      const id = randomUUID();
      this.host.insertPendingRequest(id, this.sid, classified.method, JSON.stringify(mergeApprovalDetail(classified.params, item)));
      this.host.live.set(id, { client: this, rpcId: classified.id, unsupported: !known });
      if (!known) this.host.event(this.sid, 'unsupported', classified.method);
      this.host.state(this.sid, 'approval', known ? 'Approval requested' : 'Unsupported agent request');
      return;
    }
    if (classified.kind === 'turn-completed') {
      this.busy = false;
      this.host.state(this.sid, 'completed', 'Turn completed');
    } else if (classified.kind === 'turn-failed') {
      this.busy = false;
      this.host.state(this.sid, 'failed', 'Turn failed');
    } else if (classified.kind === 'item-started') {
      rememberItem(this.items, classified.item);
      this.host.event(this.sid, 'item/started', classified.item?.type || 'item');
    } else if (classified.kind === 'item-completed') {
      if (isAgentMessageItem(classified.item)) {
        const text = agentMessageText(classified.item, this.lastMessage);
        if (text) this.host.event(this.sid, 'message', text);
        this.lastMessage = '';
      }
      this.host.event(this.sid, 'item/completed', classified.item?.type || 'item');
    } else if (classified.kind === 'agent-delta') {
      this.lastMessage = (this.lastMessage || '') + classified.delta;
      if (this.lastMessage.length > MESSAGE_CLIP_LIMIT) this.lastMessage = clipMessage(this.lastMessage);
    }
  }
}
