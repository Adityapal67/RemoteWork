import { createServer } from 'node:http';
import { randomUUID, randomBytes } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { chmodSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import QRCode from 'qrcode';
import { OpenCode } from './opencode.js';
import { Codex } from './codex.js';
import { hash } from './lib/hash.js';
import { localAccess, clientIp } from './lib/local-access.js';
import { validOrigin } from './lib/origin.js';
import { SECURITY_HEADERS } from './lib/security-headers.js';
import { deviceCookieHeader, parseAuthCookie, shouldRotateDevice } from './lib/cookie.js';
import { isAllowedTerminalKey, isPrintableTerminalText } from './lib/terminal-keys.js';
import { shouldPrintLocalToken, startupBanner } from './lib/show-token.js';
import { dashboardClickUrl } from './lib/ntfy-click.js';
import { runImmediate } from './lib/sqlite-tx.js';
import { stamp } from './lib/stamp.js';
import { readJsonFileIfExists } from './lib/json-file.js';
import { readJsonBody } from './lib/http-body.js';
import { respond, serveAsset } from './lib/http-respond.js';
import { ssePing, sseSend } from './lib/sse-frame.js';
import { parseCursor, sseReplayPlan } from './lib/sse-cursor.js';
import { openSchema } from './lib/migrate.js';
import { pairingAttempt, recordFailure } from './lib/pairing-limit.js';
import { looksLikePermissionPrompt } from './lib/terminal-prompts.js';
import { ntfyRetryDelay } from './lib/ntfy-backoff.js';
import { publishNotification } from './lib/ntfy-client.js';
import { ntfySubscribeUrl } from './lib/ntfy-url.js';
import { stopChild } from './lib/process-kill.js';
import { ensurePrivateFiles } from './lib/file-mode.js';
import { clipTerminalText } from './lib/terminal-text.js';
import { assetCacheHeaders } from './lib/asset-etag.js';
import { markUnavailable } from './lib/request-unavailable.js';
import { CLI_LABELS, DEFAULT_TMUX_CANDIDATES } from './lib/cli-labels.js';
import { describeSession, uniqueCandidates } from './lib/describe-session.js';
import { mapRequestRow } from './lib/snapshot-detail.js';
import { bearerMatches } from './lib/bearer.js';
import { resolvePublicUrl } from './lib/public-url.js';
import { codexDecisionPayload, decisionState, validateDecision } from './lib/request-decision.js';
import { DEFAULT_PORT, EVENT_PRUNE_MS, HEARTBEAT_MS, MAX_LIVE_SESSIONS, NTFY_POLL_MS, PAIR_CODE_TTL_MS, SHUTDOWN_GRACE_MS, SSE_PING_MS, TERMINAL_POLL_MS, TEST_NOTIFY_COOLDOWN_MS } from './lib/constants.js';
import { defaultStateDir, ensureStateDir, statePaths } from './lib/state-dir.js';
import { isUnsafeSessionName, parseTmuxSessions, tmux } from './lib/tmux.js';
import { clipEventDetail } from './lib/event-clip.js';
import { shouldIgnoreDisconnect } from './lib/session-state.js';
import { healthPayload } from './lib/health.js';
import { clientInfo } from './lib/package-info.js';
import { pruneEvents } from './lib/prune-events.js';
import { inspectProjectPath } from './lib/project-path.js';
import { matchUuidAction, isTerminalPath } from './lib/route.js';
import { sessionProvider } from './lib/provider.js';
import { loadUiAssets } from './lib/ui-assets.js';
import { sseHeaders } from './lib/sse-headers.js';
import { reconcilePlan } from './lib/reconcile.js';

const dir = ensureStateDir(defaultStateDir());
const paths = statePaths(dir);
if (!existsSync(paths.token)) writeFileSync(paths.token, randomBytes(32).toString('hex'), { mode: 0o600 });
const token = readFileSync(paths.token, 'utf8').trim();
const db = openSchema(new DatabaseSync(paths.db));
ensurePrivateFiles([paths.token, paths.db, paths.config, paths.cli]);
try { chmodSync(dir, 0o700); } catch {}
const live = new Map();
const sessions = new Map();
const sseClients = new Set();
const insertPendingRequest = (id, sid, method, detail) => runImmediate(db, () => {
  db.prepare('INSERT INTO requests VALUES (?,?,?,?,?,?)').run(id, sid, method, detail, 'pending', stamp());
  db.prepare('INSERT INTO outbox(id,request_id,next_try) VALUES (?,?,?)').run(randomUUID(), id, Date.now());
});
const callbacks = {
  event,
  state,
  disconnected: sid => sessions.delete(sid),
  nativeId: (sid, nativeId) => db.prepare('UPDATE sessions SET thread_id=? WHERE id=?').run(nativeId, sid),
  unavailable: id => {
    const record = markUnavailable(db, id);
    if (!record) return;
    live.delete(id);
    event(record.session_id, 'request', 'A pending request became unavailable because its agent connection ended.');
  },
  approval: (id, sid, method, detail, client, nativeId) => {
    insertPendingRequest(id, sid, method, JSON.stringify(detail));
    live.set(id, { client, nativeId });
    state(sid, 'approval', 'Approval requested');
  }
};
const host = {
  db,
  live,
  sessions,
  event: (...args) => event(...args),
  state: (...args) => state(...args),
  insertPendingRequest,
  unavailable: id => callbacks.unavailable(id)
};
const config = readJsonFileIfExists(paths.config, {});
const notificationTopic = process.env.AGENTBRIDGE_NTFY_TOPIC || config.ntfyTopic || '';
const notificationBase = process.env.AGENTBRIDGE_NTFY_URL || config.ntfyUrl || '';
let lastTestNotificationAt = 0;
const pairFailuresByIp = new Map();
const publicUrl = resolvePublicUrl({
  envUrl: process.env.AGENTBRIDGE_PUBLIC_URL,
  savedUrl: config.publicUrl
});
const cliTerminal = { name: process.env.AGENTBRIDGE_TMUX_SESSION || 'agentbridge-codex', lastPrompt: false, lastSession: '', sending: false, nextNotifyAt: 0 };
function notify(title, body, click) {
  return publishNotification(notificationTopic, title, body, click, { base: notificationBase });
}
async function terminalTarget() {
  const meta = readJsonFileIfExists(paths.cli, null);
  let running = [];
  try { running = parseTmuxSessions(await tmux(['list-sessions', '-F', '#{session_name}'])); } catch {}
  const candidates = uniqueCandidates(meta?.session, process.env.AGENTBRIDGE_TMUX_SESSION, cliTerminal.name, ...DEFAULT_TMUX_CANDIDATES);
  return { meta, name: candidates.find(candidate => running.includes(candidate)) || meta?.session || candidates[0], running };
}
async function terminalCapture() {
  const { meta, name } = await terminalTarget();
  const details = describeSession(name, meta, CLI_LABELS);
  try {
    const text = clipTerminalText(await tmux(['capture-pane', '-p', '-S', '-200', '-t', name]));
    return { available: true, session: name, text, ...details };
  } catch { return { available: false, session: name, text: '', ...details }; }
}
async function checkTerminalAttention() {
  const view = await terminalCapture();
  if (view.available && view.session !== cliTerminal.lastSession) {
    cliTerminal.lastSession = view.session;
    cliTerminal.lastPrompt = false;
    cliTerminal.nextNotifyAt = 0;
  }
  if (!view.available) { cliTerminal.lastPrompt = false; return; }
  const isPrompt = looksLikePermissionPrompt(view.text, view.agent);
  if (!isPrompt) { cliTerminal.lastPrompt = false; cliTerminal.nextNotifyAt = 0; return; }
  if (isPrompt && !cliTerminal.lastPrompt && !cliTerminal.sending && Date.now() >= cliTerminal.nextNotifyAt && notificationTopic) {
    cliTerminal.sending = true;
    try {
      await notify(`${view.label} may need attention`, `Open AgentBridge to view the live ${view.label} terminal and respond.`, dashboardClickUrl(publicUrl, { terminal: true }));
      cliTerminal.lastPrompt = true;
    } catch { cliTerminal.nextNotifyAt = Date.now() + 15000; }
    finally { cliTerminal.sending = false; }
  }
}
setInterval(checkTerminalAttention, TERMINAL_POLL_MS).unref();
async function sendNotifications() {
  if (!notificationTopic) return;
  const rows = db.prepare('SELECT o.*,r.state FROM outbox o JOIN requests r ON r.id=o.request_id WHERE o.sent=0 AND o.next_try<=?').all(Date.now());
  for (const row of rows) {
    if (row.state !== 'pending') { db.prepare('UPDATE outbox SET sent=1 WHERE id=?').run(row.id); continue; }
    try {
      await notify('AgentBridge needs attention', 'An agent is waiting for approval. Open AgentBridge to review.', dashboardClickUrl(publicUrl, { requestId: row.request_id }));
      db.prepare('UPDATE outbox SET sent=1 WHERE id=?').run(row.id);
    } catch {
      const attempts = row.attempts + 1;
      db.prepare('UPDATE outbox SET attempts=?,next_try=? WHERE id=?').run(attempts, ntfyRetryDelay(attempts), row.id);
    }
  }
}
setInterval(sendNotifications, NTFY_POLL_MS).unref();
function broadcast(type, data, id) {
  for (const res of sseClients) {
    try { sseSend(res, type, data, id); } catch { sseClients.delete(res); }
  }
}
function event(sid, kind, detail) {
  const result = db.prepare('INSERT INTO events(session_id,kind,detail,time) VALUES (?,?,?,?)').run(sid, kind, clipEventDetail(detail), stamp());
  db.prepare('UPDATE sessions SET updated=? WHERE id=?').run(stamp(), sid);
  broadcast('change', { kind, session_id: sid }, Number(result.lastInsertRowid));
}
function state(sid, value, detail) {
  const current = db.prepare('SELECT state FROM sessions WHERE id=?').get(sid)?.state;
  if (shouldIgnoreDisconnect(current, value)) {
    db.prepare('UPDATE sessions SET heartbeat=NULL WHERE id=?').run(sid);
    return;
  }
  if (value === 'disconnected') db.prepare('UPDATE sessions SET state=?,heartbeat=NULL WHERE id=?').run(value, sid);
  else db.prepare('UPDATE sessions SET state=? WHERE id=?').run(value, sid);
  event(sid, 'state', detail);
}
setInterval(() => pruneEvents(db), EVENT_PRUNE_MS).unref();
function reconcileStartup() {
  const plan = reconcilePlan(
    db.prepare("SELECT id,state FROM sessions WHERE state<>'disconnected'").all(),
    db.prepare("SELECT id,session_id FROM requests WHERE state='pending'").all(),
    db.prepare("SELECT id,session_id FROM requests WHERE state='dispatching'").all()
  );
  for (const item of plan.disconnect) {
    db.prepare("UPDATE sessions SET state='disconnected',heartbeat=NULL WHERE id=?").run(item.id);
    event(item.id, 'reconciled', item.message);
  }
  for (const item of plan.unavailable) {
    db.prepare("UPDATE requests SET state='unavailable' WHERE id=?").run(item.id);
    event(item.sessionId, 'request', item.message);
  }
  for (const item of plan.unknown) {
    db.prepare("UPDATE requests SET state='unknown' WHERE id=?").run(item.id);
    event(item.sessionId, 'request', item.message);
  }
  db.prepare("UPDATE outbox SET sent=1 WHERE request_id IN (SELECT id FROM requests WHERE state<>'pending')").run();
}
reconcileStartup();
setInterval(() => {
  const ids = [...sessions.keys()];
  if (!ids.length) return;
  const time = stamp();
  const update = db.prepare('UPDATE sessions SET heartbeat=? WHERE id=?');
  for (const id of ids) update.run(time, id);
  broadcast('beat', { time, sessions: ids });
}, HEARTBEAT_MS).unref();
const securityHeaders = SECURITY_HEADERS;
function findDevice(req) {
  const secret = parseAuthCookie(req.headers.cookie);
  if (!secret) return null;
  const row = db.prepare('SELECT id,created,last_seen,rotated FROM devices WHERE secret_hash=? AND revoked=0').get(hash(secret));
  if (!row) return null;
  return { ...row, secret };
}
const authCookie = req => /(?:^|; )agentbridge=([a-f0-9]+)/.exec(req.headers.cookie||'')?.[1];
const isLoopback = req => ['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
const isForwarded = req => Boolean(req.headers['cf-connecting-ip'] || req.headers['x-forwarded-for'] || req.headers['x-forwarded-proto'] || req.headers['x-real-ip']);
function maybeRotateCookie(req, res, device) {
  if (!device || !shouldRotateDevice(device.rotated || device.created)) return null;
  const secret = randomBytes(32).toString('hex');
  const now = stamp();
  db.prepare('UPDATE devices SET secret_hash=?, last_seen=?, rotated=? WHERE id=?').run(hash(secret), now, now, device.id);
  res.setHeader('Set-Cookie', deviceCookieHeader(secret, { secure: !localAccess(req) }));
  return secret;
}
function authenticated(req) {
  if (bearerMatches(req.headers.authorization, token) && localAccess(req)) return true;
  return !!findDevice(req);
}
function openEventStream(req, res, url) {
  res.writeHead(200, sseHeaders());
  res.write('retry: 2000\n\n');
  const cursor = parseCursor(url.searchParams.get('cursor'));
  const max = Number(db.prepare('SELECT COALESCE(MAX(id),0) AS c FROM events').get().c);
  const floor = Number(db.prepare('SELECT COALESCE(MIN(id),0) AS c FROM events').get().c);
  const plan = sseReplayPlan({ cursor, minId: floor, maxId: max });
  if (plan.type === 'reset') {
    sseSend(res, 'reset', { cursor: plan.cursor });
  } else if (plan.type === 'replay') {
    const rows = db.prepare('SELECT id,kind,session_id FROM events WHERE id>? ORDER BY id LIMIT 500').all(plan.after);
    for (const row of rows) sseSend(res, 'change', { kind: row.kind, session_id: row.session_id }, Number(row.id));
    if (rows.length === 500 && Number(rows.at(-1).id) < max) sseSend(res, 'reset', { cursor: max });
  }
  sseClients.add(res);
  let closed = false;
  const cleanup = () => {
    if (closed) return;
    closed = true;
    clearInterval(ping);
    sseClients.delete(res);
  };
  const ping = setInterval(() => {
    if (closed || res.writableEnded || res.destroyed) return cleanup();
    try { res.write(ssePing()); } catch { cleanup(); }
  }, SSE_PING_MS);
  req.on('close', cleanup);
  res.on('error', cleanup);
}
const { html, css: uiCss, js: uiJs, manifest, icon } = loadUiAssets();
const appInfo = clientInfo();
const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/' && req.method === 'GET') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', ...securityHeaders }); res.end(html); return; }
  if (url.pathname === '/api/health' && req.method === 'GET') return respond(res, 200, healthPayload({ ntfyConfigured: !!notificationTopic, publicUrl, activeSessions: sessions.size, maxLiveSessions: MAX_LIVE_SESSIONS, name: appInfo.name, version: appInfo.version }));
  if (url.pathname === '/ui.css' && req.method === 'GET') return serveAsset(res, uiCss, 'text/css; charset=utf-8', assetCacheHeaders(uiCss, 'text/css; charset=utf-8'), req);
  if (url.pathname === '/ui.js' && req.method === 'GET') return serveAsset(res, uiJs, 'text/javascript; charset=utf-8', assetCacheHeaders(uiJs, 'text/javascript; charset=utf-8'), req);
  if (url.pathname === '/manifest.webmanifest' && req.method === 'GET') return serveAsset(res, manifest, 'application/manifest+json', assetCacheHeaders(manifest, 'application/manifest+json'), req);
  if (url.pathname === '/icon.svg' && req.method === 'GET') return serveAsset(res, icon, 'image/svg+xml', assetCacheHeaders(icon, 'image/svg+xml'), req);
  if (url.pathname === '/api/pair' && req.method === 'POST') {
    if (!validOrigin(req)) return respond(res, 403, { error: 'Invalid origin' });
    try {
      const input = await readJsonBody(req);
      const now = Date.now();
      const ip = clientIp(req);
      const { recent, limited } = pairingAttempt(pairFailuresByIp, ip, now);
      if (limited) return respond(res, 429, { error: 'Too many pairing attempts. Try again in a minute.' });
      const code = String(input.code || '');
      const key = hash(code);
      const row = db.prepare('SELECT expires FROM pairings WHERE code_hash=?').get(key);
      if (!row || row.expires < now) {
        recordFailure(pairFailuresByIp, ip, now);
        return respond(res, 403, { error: 'Invalid or expired code' });
      }
      db.prepare('DELETE FROM pairings WHERE code_hash=?').run(key);
      const secret = randomBytes(32).toString('hex');
      const created = stamp();
      db.prepare('INSERT INTO devices(id,secret_hash,created,last_seen,rotated) VALUES (?,?,?,?,?)').run(randomUUID(), hash(secret), created, created, created);
      res.setHeader('Set-Cookie', deviceCookieHeader(secret, { secure: !localAccess(req) }));
      return respond(res, 200, { paired: true });
    } catch (error) { return respond(res, 400, { error: error.message }); }
  }
  if (!authenticated(req)) return respond(res, 401, { error: 'Unauthorized' });
  const device = findDevice(req);
  if (device) {
    maybeRotateCookie(req, res, device);
    db.prepare('UPDATE devices SET last_seen=? WHERE id=?').run(stamp(), device.id);
  }
  if (req.method === 'POST' && !validOrigin(req)) return respond(res, 403, { error: 'Invalid origin' });
  if (url.pathname === '/api/events' && req.method === 'GET') return openEventStream(req, res, url);
  try {
    if (url.pathname === '/api/pairing-code' && req.method === 'POST') {
      if (!localAccess(req) || !bearerMatches(req.headers.authorization, token)) return respond(res, 403, { error: 'Local token required' });
      const code = randomBytes(12).toString('hex');
      db.prepare('DELETE FROM pairings WHERE expires<?').run(Date.now());
      db.prepare('INSERT INTO pairings(code_hash,expires) VALUES (?,?)').run(hash(code), Date.now() + PAIR_CODE_TTL_MS);
      let phoneUrl = null, qr = null;
      if (publicUrl) {
        const link = new URL(publicUrl);
        link.hash = `pair=${code}`;
        phoneUrl = link.href;
        qr = await QRCode.toDataURL(phoneUrl, { errorCorrectionLevel: 'M', margin: 2, width: 280 });
      }
      return respond(res, 200, { code, phoneUrl, qr, expiresInSeconds: 300 });
    }
    if (url.pathname === '/api/devices' && req.method === 'GET') return respond(res, 200, db.prepare('SELECT id,created,last_seen,revoked FROM devices ORDER BY created DESC').all());
    if (url.pathname === '/api/notifications' && req.method === 'GET') return respond(res, 200, { subscribeUrl: ntfySubscribeUrl(notificationBase, notificationTopic) });
    if (url.pathname === '/api/notifications/test' && req.method === 'POST') {
      if (!notificationTopic) return respond(res, 409, { error: 'ntfy is not configured' });
      if (Date.now() - lastTestNotificationAt < TEST_NOTIFY_COOLDOWN_MS) return respond(res, 429, { error: 'Wait 30 seconds before sending another test' });
      lastTestNotificationAt = Date.now();
      try {
        await notify('AgentBridge test notification', 'If you can see this, ntfy delivery to this phone is working.', publicUrl || null);
        return respond(res, 200, { sent: true });
      } catch (error) { lastTestNotificationAt = 0; return respond(res, 502, { error: `ntfy delivery failed: ${error.message}` }); }
    }
    if (isTerminalPath(url.pathname) && req.method === 'GET') return respond(res, 200, await terminalCapture());
    if (isTerminalPath(url.pathname, '/input') && req.method === 'POST') {
      const input = await readJsonBody(req), text = String(input.text || '');
      if (!isPrintableTerminalText(text)) return respond(res, 400, { error: 'Enter up to 1,000 printable characters' });
      const { name } = await terminalTarget();
      if (isUnsafeSessionName(name)) return respond(res, 409, { error: 'No monitored agent CLI session is available' });
      try { await tmux(['send-keys', '-t', name, '-l', '--', text]); return respond(res, 200, { sent: true }); } catch { return respond(res, 409, { error: 'No monitored agent CLI session is available' }); }
    }
    if (isTerminalPath(url.pathname, '/key') && req.method === 'POST') {
      const input = await readJsonBody(req), key = String(input.key || '');
      if (!isAllowedTerminalKey(key)) return respond(res, 400, { error: 'Unsupported key' });
      const { name } = await terminalTarget();
      if (isUnsafeSessionName(name)) return respond(res, 409, { error: 'No monitored agent CLI session is available' });
      try { await tmux(['send-keys', '-t', name, key]); return respond(res, 200, { sent: true }); } catch { return respond(res, 409, { error: 'No monitored agent CLI session is available' }); }
    }
    const revoke = matchUuidAction(url.pathname, '/api/devices', 'revoke');
    if (revoke && req.method === 'POST') {
      if (!localAccess(req) || !bearerMatches(req.headers.authorization, token)) return respond(res, 403, { error: 'Local token required' });
      db.prepare('UPDATE devices SET revoked=1 WHERE id=?').run(revoke[1]);
      return respond(res, 200, { revoked: true });
    }
    if (url.pathname === '/api/snapshot' && req.method === 'GET') return respond(res, 200, {
      cursor: Number(db.prepare('SELECT COALESCE(MAX(id),0) AS c FROM events').get().c),
      serverTime: stamp(),
      sessions: db.prepare('SELECT * FROM sessions ORDER BY updated DESC').all(),
      requests: db.prepare("SELECT * FROM requests WHERE state IN ('pending','unknown') ORDER BY time DESC").all().map(mapRequestRow),
      events: db.prepare('SELECT * FROM events ORDER BY id DESC LIMIT 80').all()
    });
    if (url.pathname === '/api/sessions' && req.method === 'POST') {
      const input = await readJsonBody(req);
      if (!String(input.prompt || '').trim()) return respond(res, 400, { error: 'Project path and task required' });
      const inspected = inspectProjectPath(input.cwd);
      if (inspected.error) return respond(res, 400, { error: inspected.error });
      if (sessions.size >= MAX_LIVE_SESSIONS) return respond(res, 429, { error: `At most ${MAX_LIVE_SESSIONS} live agent sessions at a time. Stop one first.` });
      const provider = sessionProvider(input.provider);
      const id = randomUUID();
      db.prepare('INSERT INTO sessions(id,cwd,thread_id,state,updated,provider,heartbeat) VALUES (?,?,?,?,?,?,?)').run(id, inspected.cwd, null, 'starting', stamp(), provider, stamp());
      const client = provider === 'opencode' ? new OpenCode(id, inspected.cwd, callbacks) : new Codex(id, inspected.cwd, host);
      sessions.set(id, client);
      client.start(input.prompt).catch(err => {
        sessions.delete(id);
        if (typeof client.stop === 'function') client.stop();
        state(id, 'failed', err.message);
      });
      return respond(res, 202, { id });
    }
    const stop = matchUuidAction(url.pathname, '/api/sessions', 'stop');
    if (stop && req.method === 'POST') {
      const client = sessions.get(stop[1]);
      if (!client) return respond(res, 409, { error: 'Session connection unavailable' });
      if (typeof client.stop === 'function') client.stop();
      else stopChild(client.proc || client.process);
      return respond(res, 200, { stopped: true });
    }
    const follow = matchUuidAction(url.pathname, '/api/sessions', 'turn');
    if (follow && req.method === 'POST') {
      const input = await readJsonBody(req), client = sessions.get(follow[1]);
      if (!client) return respond(res, 409, { error: 'Session connection unavailable' });
      if (!String(input.prompt || '').trim()) return respond(res, 400, { error: 'Task required' });
      await client.followUp(input.prompt);
      return respond(res, 202, { started: true });
    }
    const match = matchUuidAction(url.pathname, '/api/requests', 'decision');
    if (match && req.method === 'POST') {
      const input = await readJsonBody(req), id = match[1], pending = live.get(id);
      if (!pending) return respond(res, 409, { error: 'Request unavailable' });
      const record = db.prepare('SELECT method,detail FROM requests WHERE id=?').get(id);
      const checked = validateDecision({
        method: record.method,
        decision: input.decision,
        answers: input.answers,
        unsupported: pending.unsupported
      });
      if (checked.error) return respond(res, 400, { error: checked.error });
      const claim = db.prepare("UPDATE requests SET state='dispatching' WHERE id=? AND state='pending'").run(id);
      if (!claim.changes) return respond(res, 409, { error: 'Already answered' });
      const sid = pending.client.sid || pending.client.sessionId;
      event(sid, 'decision', `Decision submitted: ${input.decision}`);
      try {
        if (checked.opencode) await pending.client.decide(pending.nativeId, input.decision);
        else if (checked.unsupported) pending.client.send({ id: pending.rpcId, error: { code: -32601, message: `Unsupported request: ${record.method}` } });
        else pending.client.send({ id: pending.rpcId, result: codexDecisionPayload(checked.question, input.decision, input.answers) });
        db.prepare('UPDATE requests SET state=? WHERE id=?').run(decisionState(input.decision), id);
        live.delete(id); state(sid, 'working', `Decision delivered: ${input.decision}`);
        return respond(res, 200, { status: 'delivered' });
      } catch (err) {
        db.prepare("UPDATE requests SET state='unknown' WHERE id=?").run(id);
        event(sid, 'request', 'The decision could not be confirmed. Its outcome is unknown.');
        return respond(res, 503, { error: err.message });
      }
    }
    respond(res, 404, { error: 'Not found' });
  } catch (err) { respond(res, 400, { error: err.message }); }
});
const port = Number(process.env.AGENTBRIDGE_PORT || DEFAULT_PORT);
const showToken = shouldPrintLocalToken({
  showFlag: process.argv.includes('--show-token'),
  env: process.env,
  customized: !!config.localKeyCustomized
});
server.listen(port, '127.0.0.1', () => console.log(startupBanner({
  url: `http://127.0.0.1:${port}`,
  token,
  customized: !!config.localKeyCustomized,
  showToken,
  version: appInfo.version
})));
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => {
  for (const res of sseClients) { try { res.end(); } catch {} }
  sseClients.clear();
  for (const client of sessions.values()) {
    if (typeof client.stop === 'function') client.stop();
    else stopChild(client.proc || client.process);
  }
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), SHUTDOWN_GRACE_MS).unref();
});
