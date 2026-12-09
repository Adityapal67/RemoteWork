import spawn from 'cross-spawn';
import { createServer } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { randomUUID, randomBytes, createHash, timingSafeEqual } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
import readline from 'node:readline';
import QRCode from 'qrcode';
import { OpenCode } from './opencode.js';
import { normalizeProjectPath } from './platform.js';

const dir = process.env.AGENTBRIDGE_STATE_DIR || join(homedir(), '.agentbridge');
mkdirSync(dir, { recursive: true, mode: 0o700 });
const tokenPath = join(dir, 'token');
if (!existsSync(tokenPath)) writeFileSync(tokenPath, randomBytes(32).toString('hex'), { mode: 0o600 });
const token = readFileSync(tokenPath, 'utf8').trim();
const db = new DatabaseSync(join(dir, 'state.sqlite'));
db.exec(`PRAGMA journal_mode=WAL;
PRAGMA busy_timeout=5000;
CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY, cwd TEXT, thread_id TEXT, state TEXT, updated TEXT);
CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY AUTOINCREMENT, session_id TEXT, kind TEXT, detail TEXT, time TEXT);
CREATE TABLE IF NOT EXISTS requests (id TEXT PRIMARY KEY, session_id TEXT, method TEXT, detail TEXT, state TEXT, time TEXT);
CREATE TABLE IF NOT EXISTS devices (id TEXT PRIMARY KEY, secret_hash TEXT NOT NULL, created TEXT NOT NULL, revoked INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS pairings (code_hash TEXT PRIMARY KEY, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS outbox (id TEXT PRIMARY KEY, request_id TEXT NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, next_try INTEGER NOT NULL, sent INTEGER NOT NULL DEFAULT 0);`);
const columns = table => new Set(db.prepare(`PRAGMA table_info(${table})`).all().map(column => column.name));
if (!columns('sessions').has('provider')) {
  db.exec("ALTER TABLE sessions ADD COLUMN provider TEXT NOT NULL DEFAULT 'codex'");
}
if (!columns('sessions').has('heartbeat')) {
  db.exec('ALTER TABLE sessions ADD COLUMN heartbeat TEXT');
}
const live = new Map();
const sessions = new Map();
const MAX_LIVE_SESSIONS = 3;
const sseClients = new Set();
const stamp = () => new Date().toISOString();
const insertPendingRequest = (id, sid, method, detail) => {
  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare('INSERT INTO requests VALUES (?,?,?,?,?,?)').run(id, sid, method, detail, 'pending', stamp());
    db.prepare('INSERT INTO outbox(id,request_id,next_try) VALUES (?,?,?)').run(randomUUID(), id, Date.now());
    db.exec('COMMIT');
  } catch (error) {
    try { db.exec('ROLLBACK'); } catch {}
    throw error;
  }
};
const callbacks = {
  event,
  state,
  disconnected: sid => sessions.delete(sid),
  nativeId: (sid, nativeId) => db.prepare('UPDATE sessions SET thread_id=? WHERE id=?').run(nativeId,sid),
  unavailable: id => {
    const record = db.prepare("SELECT session_id FROM requests WHERE id=? AND state='pending'").get(id);
    db.prepare("UPDATE requests SET state='unavailable' WHERE id=? AND state='pending'").run(id);
    live.delete(id);
    if (record) event(record.session_id,'request','A pending request became unavailable because its agent connection ended.');
  },
  approval: (id,sid,method,detail,client,nativeId) => {
    insertPendingRequest(id,sid,method,JSON.stringify(detail));
    live.set(id,{client,nativeId});
    state(sid,'approval','Approval requested');
  }
};
const hash = value => createHash('sha256').update(value).digest('hex');
function readJsonFile(path, fallback) {
  try { return JSON.parse(readFileSync(path, 'utf8')); } catch { return fallback; }
}
function parseHttpUrl(value) {
  if (!value || /[\r\n]/.test(value)) return '';
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:' ? value.replace(/\/$/, '') : '';
  } catch { return ''; }
}
const configPath=join(dir,'config.json');
const config=existsSync(configPath)?readJsonFile(configPath, {}):{};
const notificationTopic = process.env.AGENTBRIDGE_NTFY_TOPIC || config.ntfyTopic || '';
let lastTestNotificationAt=0;
const pairFailuresByIp=new Map();
function clientIp(req){
  const cf=String(req.headers['cf-connecting-ip']||'').trim();
  if(cf)return cf;
  const forwarded=String(req.headers['x-forwarded-for']||'').split(',')[0].trim();
  return forwarded||req.socket.remoteAddress||'unknown';
}
const savedPublicUrl=parseHttpUrl(config.publicUrl||'');
const envPublicUrl=parseHttpUrl(process.env.AGENTBRIDGE_PUBLIC_URL||'');
const publicUrl=envPublicUrl || (/(?:^|\.)trycloudflare\.com$/i.test(savedPublicUrl ? new URL(savedPublicUrl).hostname : '') ? '' : savedPublicUrl);
const cliTerminal = { name: process.env.AGENTBRIDGE_TMUX_SESSION || 'agentbridge-codex', lastPrompt: false, lastSession: '', sending: false, nextNotifyAt: 0 };
const cliMetaPath = join(dir, 'cli.json');
const cliLabels = { codex: 'Codex', claude: 'Claude Code', opencode: 'OpenCode', gemini: 'Gemini CLI', aider: 'Aider', crush: 'Crush', goose: 'Goose' };
function readCliMeta() {
  try { return JSON.parse(readFileSync(cliMetaPath, 'utf8')); } catch { return null; }
}
function describeSession(name, meta) {
  if (meta?.session === name && meta.agent) return { agent: meta.agent, label: meta.label || cliLabels[meta.agent] || 'Agent CLI' };
  const agent = name.replace(/^agentbridge-/, '');
  return { agent, label: cliLabels[agent] || 'Agent CLI' };
}
function publishNotification(title, body, click) {
  return new Promise((resolve, reject) => {
    const headers={Title:title,Priority:'high','Content-Length':Buffer.byteLength(body)};
    if(click)headers.Click=click;
    const request=httpsRequest(`https://ntfy.sh/${encodeURIComponent(notificationTopic)}`,{
      method:'POST',family:4,timeout:10000,headers
    },response=>{
      response.resume();
      if(response.statusCode>=200&&response.statusCode<300)resolve();
      else reject(Error(`ntfy ${response.statusCode}`));
    });
    request.on('timeout',()=>request.destroy(Error('ntfy timed out')));
    request.on('error',reject);
    request.end(body);
  });
}
function tmux(args) {
  return new Promise((resolve, reject) => {
    const child = spawn('tmux', args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '', stderr = '';
    child.stdout.on('data', chunk => { stdout += chunk; });
    child.stderr.on('data', chunk => { stderr += chunk; });
    child.on('error', reject);
    child.on('exit', code => code === 0 ? resolve(stdout) : reject(Error(stderr.trim() || `tmux exited (${code})`)));
  });
}
const cliPromptPatterns = {
  codex: /(?:approval required|allow once|allow for this session|run this command\?|would you like to run|do you want to run|permission required|\[y\/n\])/i,
  claude: /(?:do you want to proceed\?|do you want to make this edit|do you want to allow|allow this tool|yes, allow|❯\s*1\.\s*yes|esc to cancel)/i,
  opencode: /(?:allow once|allow always|permission required|reject)/i
};
const genericPrompt = /(?:\(y\/n\)|\[y\/n\]|\[y\/N\]|yes\/no|esc to cancel)/i;
async function terminalTarget() {
  const meta = readCliMeta();
  let running = [];
  try { running = (await tmux(['list-sessions', '-F', '#{session_name}'])).split('\n').filter(Boolean); } catch {}
  const candidates = [meta?.session, process.env.AGENTBRIDGE_TMUX_SESSION, cliTerminal.name, 'agentbridge-codex', 'agentbridge-claude', 'agentbridge-opencode', 'agentbridge-gemini', 'agentbridge-aider', 'agentbridge-custom'].filter((value, index, list) => value && list.indexOf(value) === index);
  return { meta, name: candidates.find(candidate => running.includes(candidate)) || meta?.session || candidates[0], running };
}
async function terminalCapture() {
  const { meta, name } = await terminalTarget();
  const details = describeSession(name, meta);
  try {
    const text = await tmux(['capture-pane', '-p', '-t', name]);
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
  const tail = view.text.slice(-800);
  const isPrompt = (cliPromptPatterns[view.agent]?.test(tail) || false) || genericPrompt.test(tail);
  if (!isPrompt) { cliTerminal.lastPrompt = false; cliTerminal.nextNotifyAt = 0; return; }
  if (isPrompt && !cliTerminal.lastPrompt && !cliTerminal.sending && Date.now()>=cliTerminal.nextNotifyAt && notificationTopic) {
    cliTerminal.sending = true;
    try {
      await publishNotification(`${view.label} may need attention`,`Open AgentBridge to view the live ${view.label} terminal and respond.`,publicUrl?`${publicUrl.replace(/\/$/,'')}/?terminal=1`:null);
      cliTerminal.lastPrompt = true;
    } catch { cliTerminal.nextNotifyAt = Date.now()+15000; }
    finally { cliTerminal.sending = false; }
  }
}
setInterval(checkTerminalAttention, 2500).unref();
async function sendNotifications() {
  if (!notificationTopic) return;
  const rows = db.prepare('SELECT o.*,r.state FROM outbox o JOIN requests r ON r.id=o.request_id WHERE o.sent=0 AND o.next_try<=?').all(Date.now());
  for (const row of rows) {
    if (row.state !== 'pending') { db.prepare('UPDATE outbox SET sent=1 WHERE id=?').run(row.id); continue; }
    try {
      await publishNotification('AgentBridge needs attention','An agent is waiting for approval. Open AgentBridge to review.',publicUrl?`${publicUrl.replace(/\/$/,'')}/?request=${row.request_id}`:null);
      db.prepare('UPDATE outbox SET sent=1 WHERE id=?').run(row.id);
    } catch {
      const attempts = row.attempts + 1;
      db.prepare('UPDATE outbox SET attempts=?,next_try=? WHERE id=?').run(attempts,Date.now()+Math.min(600000,1000*2**Math.min(attempts,9)),row.id);
    }
  }
}
setInterval(sendNotifications,5000).unref();
const EVENT_RETENTION = 5000;
function sseSend(res, type, data, id) {
  if (res.writableEnded || res.destroyed) return;
  let frame = '';
  if (id !== undefined) frame += `id: ${id}\n`;
  frame += `event: ${type}\ndata: ${JSON.stringify(data)}\n\n`;
  res.write(frame);
}
function broadcast(type, data, id) {
  for (const res of sseClients) {
    try { sseSend(res, type, data, id); } catch { sseClients.delete(res); }
  }
}
function event(sid, kind, detail) {
  const result = db.prepare('INSERT INTO events(session_id,kind,detail,time) VALUES (?,?,?,?)').run(sid,kind,String(detail).slice(0,500),stamp());
  db.prepare('UPDATE sessions SET updated=? WHERE id=?').run(stamp(),sid);
  broadcast('change',{kind,session_id:sid},Number(result.lastInsertRowid));
}
function state(sid, value, detail) {
  const current = db.prepare('SELECT state FROM sessions WHERE id=?').get(sid)?.state;
  if (value === 'disconnected' && current === 'failed') {
    db.prepare('UPDATE sessions SET heartbeat=NULL WHERE id=?').run(sid);
    return;
  }
  if (value === 'disconnected') db.prepare('UPDATE sessions SET state=?,heartbeat=NULL WHERE id=?').run(value,sid);
  else db.prepare('UPDATE sessions SET state=? WHERE id=?').run(value,sid);
  event(sid,'state',detail);
}
function pruneEvents() {
  db.prepare('DELETE FROM events WHERE id <= (SELECT MAX(id)-? FROM events)').run(EVENT_RETENTION);
}
setInterval(pruneEvents, 600000).unref();
function reconcileStartup() {
  for (const session of db.prepare("SELECT id,state FROM sessions WHERE state<>'disconnected'").all()) {
    db.prepare("UPDATE sessions SET state='disconnected',heartbeat=NULL WHERE id=?").run(session.id);
    event(session.id,'reconciled',`Companion restarted; the previous ${session.state} connection is gone.`);
  }
  for (const request of db.prepare("SELECT id,session_id FROM requests WHERE state='pending'").all()) {
    db.prepare("UPDATE requests SET state='unavailable' WHERE id=?").run(request.id);
    event(request.session_id,'request','A pending request became unavailable after a companion restart.');
  }
  for (const request of db.prepare("SELECT id,session_id FROM requests WHERE state='dispatching'").all()) {
    db.prepare("UPDATE requests SET state='unknown' WHERE id=?").run(request.id);
    event(request.session_id,'request','The companion stopped while a decision was being sent. Its outcome is unknown.');
  }
  db.prepare("UPDATE outbox SET sent=1 WHERE request_id IN (SELECT id FROM requests WHERE state<>'pending')").run();
}
reconcileStartup();
setInterval(() => {
  const ids = [...sessions.keys()];
  if (!ids.length) return;
  const time = stamp();
  const update = db.prepare('UPDATE sessions SET heartbeat=? WHERE id=?');
  for (const id of ids) update.run(time,id);
  broadcast('beat',{time,sessions:ids});
}, 10000).unref();
function mergeApprovalDetail(params, item) {
  const detail = { ...(params || {}) };
  const source = item && typeof item === 'object' ? item : {};
  const command = params?.command || params?.commandLine || source.command || source.commandLine;
  if (Array.isArray(command)) detail.command = command.join(' ');
  else if (command) detail.command = command;
  const cwd = params?.cwd || source.cwd;
  if (cwd) detail.cwd = cwd;
  const changes = params?.changes || source.changes || source.files || source.diff;
  if (changes) detail.changes = changes;
  if (item) detail.item = item;
  return detail;
}
function clipMessage(text) {
  const value = String(text || '');
  if (value.length <= 8000) return value;
  return value.slice(0, 4000) + '\n…\n' + value.slice(-4000);
}
function agentMessageText(item, buffered) {
  const content = Array.isArray(item?.content)
    ? item.content.map(part => (typeof part === 'string' ? part : part?.text || '')).join('')
    : '';
  const fromItem = item?.text || item?.message || content;
  return clipMessage(fromItem || buffered || '');
}
class Codex {
  constructor(sid,cwd) {
    this.sid=sid; this.cwd=cwd; this.next=1; this.pending=new Map(); this.items=new Map(); this.busy=false; this.lastMessage='';
    this.proc=spawn('codex',['app-server'],{cwd,stdio:['pipe','pipe','pipe']});
    readline.createInterface({input:this.proc.stdout}).on('line',line=>this.receive(line));
    this.proc.stderr.on('data',data=>event(sid,'diagnostic',data.toString()));
    this.proc.on('error',err=>{sessions.delete(sid);db.prepare('UPDATE sessions SET heartbeat=NULL WHERE id=?').run(sid);state(sid,'failed',err.message)});
    this.proc.on('exit',(code)=>{
      this.busy=false;
      for(const [id,p] of live) if(p.client===this)callbacks.unavailable(id);
      for(const p of this.pending.values())p.reject(Error('Codex exited'));
      this.pending.clear();sessions.delete(sid);state(sid,'disconnected',`Codex exited (${code})`);
    });
  }
  send(msg){this.proc.stdin.write(JSON.stringify(msg)+'\n')}
  call(method,params){
    const id=this.next++;
    return new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>{
        if(!this.pending.has(id))return;
        this.pending.delete(id);
        reject(Error(`${method} timed out`));
      },30000);
      this.pending.set(id,{
        resolve:value=>{clearTimeout(timer);resolve(value)},
        reject:error=>{clearTimeout(timer);reject(error)}
      });
      try{this.send({id,method,params})}
      catch(error){clearTimeout(timer);this.pending.delete(id);reject(error)}
    });
  }
  stop(){try{this.proc?.kill('SIGTERM')}catch{}}
  async start(prompt){
    try{
      await this.call('initialize',{clientInfo:{name:'agentbridge',version:'0.4.0'},capabilities:{experimentalApi:true}});
      this.send({method:'initialized'});
      const result=await this.call('thread/start',{cwd:this.cwd});
      const threadId=result.thread?.id;
      if(!threadId)throw Error('No Codex thread ID');
      db.prepare('UPDATE sessions SET thread_id=? WHERE id=?').run(threadId,this.sid);
      state(this.sid,'working','Thread started');
      this.busy=true;
      await this.call('turn/start',{threadId,input:[{type:'text',text:prompt}]});
    }catch(error){
      this.busy=false;
      this.stop();
      throw error;
    }
  }
  async followUp(prompt){
    if(this.busy)throw Error('Session is busy or unavailable');
    const session=db.prepare('SELECT thread_id,state FROM sessions WHERE id=?').get(this.sid);
    if(!session?.thread_id || session.state==='working' || session.state==='approval' || session.state==='starting')throw Error('Session is busy or unavailable');
    this.busy=true;
    try{
      state(this.sid,'working','Follow-up submitted');
      await this.call('turn/start',{threadId:session.thread_id,input:[{type:'text',text:prompt}]});
    }catch(error){
      this.busy=false;
      throw error;
    }
  }
  receive(line){
    let msg;try{msg=JSON.parse(line)}catch{return}
    if(msg.id!==undefined&&!msg.method){const p=this.pending.get(msg.id);if(!p)return;this.pending.delete(msg.id);msg.error?p.reject(Error(msg.error.message||'RPC error')):p.resolve(msg.result);return}
    if(msg.id!==undefined&&msg.method){
      const known=['item/commandExecution/requestApproval','item/fileChange/requestApproval','item/tool/requestUserInput'].includes(msg.method);
      const params=msg.params||{};
      const itemId=params.itemId||params.item_id;
      const item=itemId?this.items.get(itemId):null;
      const id=randomUUID();
      insertPendingRequest(id,this.sid,msg.method,JSON.stringify(mergeApprovalDetail(params,item)));
      live.set(id,{client:this,rpcId:msg.id,unsupported:!known});
      if(!known)event(this.sid,'unsupported',msg.method);
      state(this.sid,'approval',known?'Approval requested':'Unsupported agent request');return;
    }
    if(msg.method==='turn/completed'){this.busy=false;state(this.sid,'completed','Turn completed')}
    else if(msg.method==='turn/failed'){this.busy=false;state(this.sid,'failed','Turn failed')}
    else if(msg.method==='item/started'){
      const item=msg.params?.item;
      if(item?.id){
        this.items.set(item.id,item);
        if(this.items.size>100)this.items.delete(this.items.keys().next().value);
      }
      event(this.sid,msg.method,item?.type||'item');
    }
    else if(msg.method==='item/completed'){
      const item=msg.params?.item;
      if(item?.type==='agentMessage'||item?.type==='agent_message'){
        const text=agentMessageText(item,this.lastMessage);
        if(text)event(this.sid,'message',text);
        this.lastMessage='';
      }
      event(this.sid,msg.method,item?.type||'item');
    }
    else if(msg.method==='item/agentMessage/delta'){
      this.lastMessage=(this.lastMessage||'')+(msg.params?.delta||'');
      if(this.lastMessage.length>8000)this.lastMessage=clipMessage(this.lastMessage);
    }
  }
}
const securityHeaders = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'X-Frame-Options': 'DENY',
  'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; connect-src 'self'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'"
};
function respond(res,code,data){res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store',...securityHeaders});res.end(JSON.stringify(data))}
async function readBody(req){let raw='';for await(const chunk of req){raw+=chunk;if(raw.length>16384)throw Error('Body too large')}if(!raw)throw Error('JSON body required');return JSON.parse(raw)}
const html=readFileSync(new URL('./ui.html',import.meta.url),'utf8');
const authCookie = req => /(?:^|; )agentbridge=([a-f0-9]+)/.exec(req.headers.cookie||'')?.[1];
const isLoopback = req => ['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
const isForwarded = req => Boolean(req.headers['cf-connecting-ip'] || req.headers['x-forwarded-for'] || req.headers['x-forwarded-proto'] || req.headers['x-real-ip']);
const localAccess = req => isLoopback(req) && !isForwarded(req) && /^(127\.0\.0\.1|localhost)(:\d+)?$/.test(req.headers.host||'');
function bearerMatches(header) {
  if (!header?.startsWith('Bearer ')) return false;
  const given = Buffer.from(hash(header.slice(7)), 'hex');
  const expected = Buffer.from(hash(token), 'hex');
  return given.length === expected.length && timingSafeEqual(given, expected);
}
function authenticated(req) {
  if(bearerMatches(req.headers.authorization) && localAccess(req)) return true;
  const secret=authCookie(req);
  if(!secret) return false;
  const digest=hash(secret);
  return !!db.prepare('SELECT id FROM devices WHERE secret_hash=? AND revoked=0').get(digest);
}
function validOrigin(req) {
  const origin=req.headers.origin;
  if(!origin) return false;
  const host=req.headers.host;
  const expected=`${localAccess(req)?'http':'https'}://${host}`;
  return origin===expected;
}
function openEventStream(req,res,url) {
  res.writeHead(200,{
    'Content-Type':'text/event-stream; charset=utf-8',
    'Cache-Control':'no-store, no-transform',
    Connection:'keep-alive',
    'X-Accel-Buffering':'no',
    ...securityHeaders
  });
  res.write('retry: 2000\n\n');
  const raw=url.searchParams.get('cursor');
  const cursor=raw===null?null:Number(raw);
  const max=Number(db.prepare('SELECT COALESCE(MAX(id),0) AS c FROM events').get().c);
  const floor=Number(db.prepare('SELECT COALESCE(MIN(id),0) AS c FROM events').get().c);
  const expired=cursor!==null && floor>0 && cursor<floor-1;
  if(cursor===null || !Number.isInteger(cursor) || cursor<0 || expired){
    sseSend(res,'reset',{cursor:max});
  }else if(cursor<max){
    const rows=db.prepare('SELECT id,kind,session_id FROM events WHERE id>? ORDER BY id LIMIT 500').all(cursor);
    for(const row of rows)sseSend(res,'change',{kind:row.kind,session_id:row.session_id},Number(row.id));
    if(rows.length===500&&Number(rows.at(-1).id)<max)sseSend(res,'reset',{cursor:max});
  }
  sseClients.add(res);
  let closed=false;
  const cleanup=()=>{
    if(closed)return;
    closed=true;
    clearInterval(ping);
    sseClients.delete(res);
  };
  const ping=setInterval(()=>{
    if(closed||res.writableEnded||res.destroyed)return cleanup();
    try{res.write(': ping\n\n')}catch{cleanup()}
  },15000);
  req.on('close',cleanup);
  res.on('error',cleanup);
}
const server=createServer(async(req,res)=>{
  const url=new URL(req.url,'http://localhost');
  if(url.pathname==='/'&&req.method==='GET'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store',...securityHeaders});res.end(html);return}
  if(url.pathname==='/api/pair'&&req.method==='POST'){
    if(!validOrigin(req))return respond(res,403,{error:'Invalid origin'});
    try {
      const input=await readBody(req);
      const now=Date.now();
      const ip=clientIp(req);
      const recent=(pairFailuresByIp.get(ip)||[]).filter(time=>time>now-60000);
      pairFailuresByIp.set(ip,recent);
      if(recent.length>=8)return respond(res,429,{error:'Too many pairing attempts. Try again in a minute.'});
      const code=String(input.code||'');
      const key=hash(code);
      const row=db.prepare('SELECT expires FROM pairings WHERE code_hash=?').get(key);
      if(!row || row.expires<now){
        recent.push(now);
        pairFailuresByIp.set(ip,recent);
        return respond(res,403,{error:'Invalid or expired code'});
      }
      db.prepare('DELETE FROM pairings WHERE code_hash=?').run(key);
      const secret=randomBytes(32).toString('hex');
      db.prepare('INSERT INTO devices(id,secret_hash,created) VALUES (?,?,?)').run(randomUUID(),hash(secret),stamp());
      res.setHeader('Set-Cookie',`agentbridge=${secret}; HttpOnly; SameSite=Strict; Path=/; ${localAccess(req)?'':'Secure; ' }Max-Age=2592000`);
      return respond(res,200,{paired:true});
    } catch(error){return respond(res,400,{error:error.message})}
  }
  if(!authenticated(req))return respond(res,401,{error:'Unauthorized'});
  if(req.method==='POST'&&!validOrigin(req))return respond(res,403,{error:'Invalid origin'});
  if(url.pathname==='/api/events'&&req.method==='GET')return openEventStream(req,res,url);
  try{
    if(url.pathname==='/api/pairing-code'&&req.method==='POST'){
      if(!localAccess(req) || !bearerMatches(req.headers.authorization))return respond(res,403,{error:'Local token required'});
      const code=randomBytes(12).toString('hex');
      db.prepare('DELETE FROM pairings WHERE expires<?').run(Date.now());
      db.prepare('INSERT INTO pairings(code_hash,expires) VALUES (?,?)').run(hash(code),Date.now()+300000);
      let phoneUrl=null,qr=null;
      if(publicUrl){
        const link=new URL(publicUrl);
        link.hash=`pair=${code}`;
        phoneUrl=link.href;
        qr=await QRCode.toDataURL(phoneUrl,{errorCorrectionLevel:'M',margin:2,width:280});
      }
      return respond(res,200,{code,phoneUrl,qr,expiresInSeconds:300});
    }
    if(url.pathname==='/api/devices'&&req.method==='GET')return respond(res,200,db.prepare('SELECT id,created,revoked FROM devices ORDER BY created DESC').all());
    if(url.pathname==='/api/health'&&req.method==='GET')return respond(res,200,{ok:true,ntfyConfigured:!!notificationTopic,publicUrl:publicUrl||null,activeSessions:sessions.size,maxLiveSessions:MAX_LIVE_SESSIONS});
    if(url.pathname==='/api/notifications'&&req.method==='GET')return respond(res,200,{subscribeUrl:notificationTopic?`ntfy://ntfy.sh/${encodeURIComponent(notificationTopic)}?display=AgentBridge`:null});
    if(url.pathname==='/api/notifications/test'&&req.method==='POST'){
      if(!notificationTopic)return respond(res,409,{error:'ntfy is not configured'});
      if(Date.now()-lastTestNotificationAt<30000)return respond(res,429,{error:'Wait 30 seconds before sending another test'});
      lastTestNotificationAt=Date.now();
      try{
        await publishNotification('AgentBridge test notification','If you can see this, ntfy delivery to this phone is working.',publicUrl||null);
        return respond(res,200,{sent:true});
      }catch(error){lastTestNotificationAt=0;return respond(res,502,{error:`ntfy delivery failed: ${error.message}`})}
    }
    if((url.pathname==='/api/terminal'||url.pathname==='/api/codex-cli')&&req.method==='GET')return respond(res,200,await terminalCapture());
    if((url.pathname==='/api/terminal/input'||url.pathname==='/api/codex-cli/input')&&req.method==='POST'){
      const input=await readBody(req),text=String(input.text||'');
      if(!text||text.length>1000||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text))return respond(res,400,{error:'Enter up to 1,000 printable characters'});
      const {name}=await terminalTarget();
      if(!name||name.startsWith('-'))return respond(res,409,{error:'No monitored agent CLI session is available'});
      try{await tmux(['send-keys','-t',name,'-l','--',text]);return respond(res,200,{sent:true})}catch{return respond(res,409,{error:'No monitored agent CLI session is available'})}
    }
    if((url.pathname==='/api/terminal/key'||url.pathname==='/api/codex-cli/key')&&req.method==='POST'){
      const input=await readBody(req),key=String(input.key||'');
      if(!['Enter','Escape','Tab','Space','Up','Down','Left','Right','PageUp','PageDown','Home','End','BSpace','C-c','C-d','C-l','y','n','1','2','3','4','5','6','7','8','9'].includes(key))return respond(res,400,{error:'Unsupported key'});
      const {name}=await terminalTarget();
      if(!name||name.startsWith('-'))return respond(res,409,{error:'No monitored agent CLI session is available'});
      try{await tmux(['send-keys','-t',name,key]);return respond(res,200,{sent:true})}catch{return respond(res,409,{error:'No monitored agent CLI session is available'})}
    }
    const revoke=/^\/api\/devices\/([\da-f-]+)\/revoke$/.exec(url.pathname);
    if(revoke&&req.method==='POST'){
      if(!localAccess(req) || !bearerMatches(req.headers.authorization))return respond(res,403,{error:'Local token required'});
      db.prepare('UPDATE devices SET revoked=1 WHERE id=?').run(revoke[1]);
      return respond(res,200,{revoked:true});
    }
    if(url.pathname==='/api/snapshot'&&req.method==='GET')return respond(res,200,{
      cursor:Number(db.prepare('SELECT COALESCE(MAX(id),0) AS c FROM events').get().c),
      serverTime:stamp(),
      sessions:db.prepare('SELECT * FROM sessions ORDER BY updated DESC').all(),
      requests:db.prepare("SELECT * FROM requests WHERE state IN ('pending','unknown') ORDER BY time DESC").all().map(r=>{
        let detail=r.detail;
        try{detail=JSON.parse(r.detail)}catch{detail={raw:String(r.detail||'')}}
        return {...r,detail};
      }),
      events:db.prepare('SELECT * FROM events ORDER BY id DESC LIMIT 80').all()});
    if(url.pathname==='/api/sessions'&&req.method==='POST'){
      const input=await readBody(req),cwd=normalizeProjectPath(input.cwd);
      if(!String(input.cwd||'').trim()||!String(input.prompt||'').trim())return respond(res,400,{error:'Project path and task required'});
      let cwdStats; try { cwdStats=statSync(cwd); } catch { return respond(res,400,{error:'Project path and task required'}); }
      if(!cwdStats.isDirectory())return respond(res,400,{error:'Project path and task required'});
      if(sessions.size>=MAX_LIVE_SESSIONS)return respond(res,429,{error:`At most ${MAX_LIVE_SESSIONS} live agent sessions at a time. Stop one first.`});
      const provider=input.provider==='opencode'?'opencode':'codex';
      const id=randomUUID();db.prepare('INSERT INTO sessions(id,cwd,thread_id,state,updated,provider,heartbeat) VALUES (?,?,?,?,?,?,?)').run(id,cwd,null,'starting',stamp(),provider,stamp());
      const client=provider==='opencode'?new OpenCode(id,cwd,callbacks):new Codex(id,cwd);sessions.set(id,client);
      client.start(input.prompt).catch(err=>state(id,'failed',err.message));
      return respond(res,202,{id});
    }
    const stop=/^\/api\/sessions\/([\da-f-]+)\/stop$/.exec(url.pathname);
    if(stop&&req.method==='POST'){
      const client=sessions.get(stop[1]);
      if(!client)return respond(res,409,{error:'Session connection unavailable'});
      if(typeof client.stop==='function')client.stop();
      else try{(client.proc||client.process)?.kill('SIGTERM')}catch{}
      return respond(res,200,{stopped:true});
    }
    const follow=/^\/api\/sessions\/([\da-f-]+)\/turn$/.exec(url.pathname);
    if(follow&&req.method==='POST'){
      const input=await readBody(req),client=sessions.get(follow[1]);
      if(!client)return respond(res,409,{error:'Session connection unavailable'});
      if(!String(input.prompt||'').trim())return respond(res,400,{error:'Task required'});
      await client.followUp(input.prompt);
      return respond(res,202,{started:true});
    }
    const match=/^\/api\/requests\/([\da-f-]+)\/decision$/.exec(url.pathname);
    if(match&&req.method==='POST'){
      const input=await readBody(req),id=match[1],pending=live.get(id);
      if(!['approve','deny','answer'].includes(input.decision))return respond(res,400,{error:'Invalid decision'});
      if(!pending)return respond(res,409,{error:'Request unavailable'});
      const record=db.prepare('SELECT method,detail FROM requests WHERE id=?').get(id);
      const question=record.method==='item/tool/requestUserInput';
      const opencode=record.method==='opencode/permission';
      const known=question||opencode||record.method==='item/commandExecution/requestApproval'||record.method==='item/fileChange/requestApproval';
      const unsupported=pending.unsupported||!known;
      if(question && (input.decision!=='answer' || typeof input.answers!=='object' || !input.answers))return respond(res,400,{error:'Answers required'});
      if(!question && input.decision==='answer')return respond(res,400,{error:'Choose approve or deny'});
      if(unsupported && input.decision!=='deny')return respond(res,400,{error:'Unsupported requests can only be dismissed'});
      const claim=db.prepare("UPDATE requests SET state='dispatching' WHERE id=? AND state='pending'").run(id);
      if(!claim.changes)return respond(res,409,{error:'Already answered'});
      const sid=pending.client.sid||pending.client.sessionId;
      event(sid,'decision',`Decision submitted: ${input.decision}`);
      try{
        if(opencode) await pending.client.decide(pending.nativeId,input.decision);
        else if(unsupported) pending.client.send({id:pending.rpcId,error:{code:-32601,message:`Unsupported request: ${record.method}`}});
        else pending.client.send({id:pending.rpcId,result:question?{answers:input.answers}:{decision:input.decision==='approve'?'accept':'decline'}});
        db.prepare('UPDATE requests SET state=? WHERE id=?').run(input.decision==='answer'?'answered':input.decision==='approve'?'approved':'denied',id);
        live.delete(id);state(sid,'working',`Decision delivered: ${input.decision}`);
        return respond(res,200,{status:'delivered'});
      }catch(err){
        db.prepare("UPDATE requests SET state='unknown' WHERE id=?").run(id);
        event(sid,'request','The decision could not be confirmed. Its outcome is unknown.');
        return respond(res,503,{error:err.message});
      }
    }
    respond(res,404,{error:'Not found'});
  }catch(err){respond(res,400,{error:err.message})}
});
const port=Number(process.env.AGENTBRIDGE_PORT||4317);
server.listen(port,'127.0.0.1',()=>console.log(`AgentBridge http://127.0.0.1:${port}\n${config.localKeyCustomized?'Local key: configured':`Token: ${token}`}`));
for (const signal of ['SIGINT','SIGTERM']) process.on(signal, () => {
  for (const res of sseClients) { try { res.end(); } catch {} }
  sseClients.clear();
  for (const client of sessions.values()) (client.proc || client.process)?.kill('SIGTERM');
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 3000).unref();
});
