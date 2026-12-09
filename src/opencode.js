import spawn from 'cross-spawn';
import { createServer } from 'node:net';
import { randomUUID } from 'node:crypto';
import readline from 'node:readline';

async function freePort() {
  return new Promise((resolve, reject) => {
    const listener = createServer();
    listener.once('error', reject);
    listener.listen(0, '127.0.0.1', () => {
      const port = listener.address().port;
      listener.close(() => resolve(port));
    });
  });
}

export class OpenCode {
  constructor(sessionId, cwd, callbacks) {
    this.sessionId = sessionId;
    this.cwd = cwd;
    this.callbacks = callbacks;
    this.pending = new Map();
    this.stopped = false;
    this.watchAbort = null;
    this.busy = false;
  }

  async request(path, method = 'GET', body) {
    const response = await fetch(this.base + path, {
      method,
      headers: { 'Content-Type': 'application/json', Authorization: 'Basic ' + Buffer.from(`opencode:${this.password}`).toString('base64') },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(10000)
    });
    if (!response.ok) throw Error(`OpenCode ${method} ${path}: ${response.status} ${await response.text()}`);
    return response.status === 204 ? null : response.json();
  }

  async start(prompt) {
    const port = await freePort();
    this.base = `http://127.0.0.1:${port}`;
    this.process = spawn('opencode', ['serve', '--hostname', '127.0.0.1', '--port', String(port)], {
      cwd: this.cwd, stdio: ['ignore', 'pipe', 'pipe']
    });
    const readyPassword = new Promise((resolve, reject) => {
      let settled = false;
      let timer;
      const finish = (error, value) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        error ? reject(error) : resolve(value);
      };
      readline.createInterface({ input: this.process.stdout }).on('line', line => {
        const match = /^server password (.+)$/.exec(line);
        if (match) finish(null, match[1]);
      });
      this.process.once('exit', () => finish(Error('OpenCode exited before authentication')));
      timer = setTimeout(() => finish(Error('OpenCode did not provide a server password')), 10000);
      timer.unref();
    });
    this.process.stderr.on('data', data => this.callbacks.event(this.sessionId, 'diagnostic', data.toString().trim()));
    this.process.on('error', error => {
      this.stopped = true;
      clearInterval(this.poll);
      this.callbacks.disconnected?.(this.sessionId);
      this.callbacks.state(this.sessionId, 'failed', error.message);
    });
    this.process.on('exit', code => {
      this.stopped = true;
      this.busy = false;
      clearInterval(this.poll);
      for (const publicId of this.pending.values()) this.callbacks.unavailable(publicId);
      this.pending.clear();
      this.callbacks.state(this.sessionId, 'disconnected', `OpenCode exited (${code})`);
      this.callbacks.disconnected?.(this.sessionId);
    });
    try {
      this.password = await readyPassword;
      let ready = false;
      for (let attempt = 0; attempt < 50; attempt++) {
        if (this.stopped) throw Error('OpenCode exited during startup');
        try { await this.request('/api/info'); ready = true; break; } catch { await new Promise(done => setTimeout(done, 200)); }
      }
      if (!ready) throw Error('OpenCode server did not start');
      const created = await this.request('/api/session', 'POST', { location: { directory: this.cwd } });
      this.nativeId = created.data?.id;
      if (!this.nativeId) throw Error('OpenCode did not return a session ID');
      this.callbacks.nativeId(this.sessionId, this.nativeId);
      this.watch();
      await this.followUp(prompt);
      this.poll = setInterval(() => this.reconcile().catch(error => this.callbacks.event(this.sessionId, 'connection', error.message)), 5000);
      this.poll.unref();
    } catch (error) {
      this.stop();
      throw error;
    }
  }

  stop() {
    this.stopped = true;
    this.busy = false;
    clearInterval(this.poll);
    this.watchAbort?.abort();
    try { this.process?.kill('SIGTERM'); } catch {}
  }

  async followUp(prompt) {
    if (this.stopped || !this.nativeId) throw Error('OpenCode session unavailable');
    if (this.busy) throw Error('Session is busy or unavailable');
    try {
      const session = await this.request(`/api/session/${encodeURIComponent(this.nativeId)}`);
      const info = session.data;
      if (info?.time?.busy && (!info.time.idle || info.time.busy > info.time.idle)) {
        throw Error('Session is busy or unavailable');
      }
    } catch (error) {
      if (error.message === 'Session is busy or unavailable') throw error;
    }
    this.busy = true;
    try {
      await this.request(`/api/session/${encodeURIComponent(this.nativeId)}/prompt`, 'POST', { text: prompt });
      this.callbacks.state(this.sessionId, 'working', 'Prompt sent to OpenCode');
    } catch (error) {
      this.busy = false;
      throw error;
    }
  }

  async reconcile() {
    if (this.stopped || !this.nativeId) return;
    const path = `/api/session/${encodeURIComponent(this.nativeId)}`;
    const [session, permissions] = await Promise.all([
      this.request(path), this.request(path + '/permission')
    ]);
    const pending = new Set();
    for (const request of permissions.data || []) {
      pending.add(request.id);
      if (!this.pending.has(request.id)) {
        const publicId = randomUUID();
        this.pending.set(request.id, publicId);
        this.callbacks.approval(publicId, this.sessionId, 'opencode/permission', request, this, request.id);
      }
    }
    for (const [nativeId, publicId] of this.pending) {
      if (!pending.has(nativeId)) {
        this.pending.delete(nativeId);
        this.callbacks.unavailable(publicId);
      }
    }
    const info = session.data;
    if (!pending.size && info?.time?.idle && (!info.time.busy || info.time.idle >= info.time.busy)) {
      this.busy = false;
      if (this.lastIdle !== info.time.idle) {
        this.lastIdle = info.time.idle;
        this.callbacks.state(this.sessionId, info.outcome === 'failed' ? 'failed' : 'completed', 'OpenCode turn ended');
      }
    }
  }

  async watch() {
    while (!this.stopped) {
      this.watchAbort = new AbortController();
      try {
        const response = await fetch(this.base + '/api/event', {
          headers: { Authorization: 'Basic ' + Buffer.from(`opencode:${this.password}`).toString('base64') },
          signal: this.watchAbort.signal
        });
        if (!response.ok || !response.body) throw Error(`Event stream ${response.status}`);
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        while (!this.stopped) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          let boundary;
          while ((boundary = buffer.indexOf('\n\n')) >= 0) {
            const chunk = buffer.slice(0, boundary);
            buffer = buffer.slice(boundary + 2);
            const line = chunk.split('\n').find(part => part.startsWith('data:'));
            if (line) try { this.onEvent(JSON.parse(line.slice(5).trim())); } catch {}
          }
        }
      } catch (error) {
        if (!this.stopped && error.name !== 'AbortError') this.callbacks.event(this.sessionId, 'connection', error.message);
      }
      if (!this.stopped) await new Promise(done => setTimeout(done, 1500));
    }
  }

  onEvent(item) {
    const data = item.data || {};
    const sessionId = data.sessionID || data.sessionId || data.session?.id;
    if (sessionId !== this.nativeId) return;
    if (item.type === 'permission.asked') {
      if (!data.id || this.pending.has(data.id)) return;
      const publicId = randomUUID();
      this.pending.set(data.id, publicId);
      this.callbacks.approval(publicId, this.sessionId, 'opencode/permission', data, this, data.id);
    } else if (item.type === 'permission.replied') {
      const publicId = this.pending.get(data.requestID);
      if (publicId) { this.pending.delete(data.requestID); this.callbacks.unavailable(publicId); }
    } else if (item.type === 'session.idle' || item.type === 'session.execution.succeeded') {
      this.busy = false;
      this.callbacks.state(this.sessionId, 'completed', 'OpenCode turn completed');
    } else if (item.type === 'session.execution.failed') {
      this.busy = false;
      this.callbacks.state(this.sessionId, 'failed', data.error?.message || 'OpenCode turn failed');
    } else if (item.type === 'session.tool.called' || item.type === 'session.step.started') {
      this.callbacks.event(this.sessionId, item.type, data.name || data.tool || 'Working');
    }
  }

  async decide(nativeRequestId, decision) {
    await this.request(`/api/session/${encodeURIComponent(this.nativeId)}/permission/${encodeURIComponent(nativeRequestId)}/reply`, 'POST', {
      decision: decision === 'approve' ? 'once' : 'reject'
    });
    this.pending.delete(nativeRequestId);
  }
}
