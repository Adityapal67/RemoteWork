import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';

const dir=mkdtempSync(join(tmpdir(),'agentbridge-pairing-'));
const port=await new Promise((resolve,reject)=>{
  const listener=createServer();
  listener.once('error',reject);
  listener.listen(0,'127.0.0.1',()=>{
    const freePort=listener.address().port;
    listener.close(()=>resolve(freePort));
  });
});
const topic=`agentbridge-smoke-${randomBytes(16).toString('hex')}`;
writeFileSync(join(dir,'config.json'),JSON.stringify({publicUrl:'https://phone.example',ntfyTopic:topic}));
const child=spawn(process.execPath,['src/server.js'],{
  cwd:fileURLToPath(new URL('..',import.meta.url)),
  env:{...process.env,AGENTBRIDGE_STATE_DIR:dir,AGENTBRIDGE_PORT:String(port)},
  stdio:['ignore','pipe','pipe']
});
let diagnostics='';
child.stderr.on('data',chunk=>{diagnostics+=chunk.toString()});
child.stdout.resume();
const local=`http://127.0.0.1:${port}`;
function remote(path,method='GET',body,cookie){
  return new Promise((resolve,reject)=>{
    const payload=body===undefined?undefined:JSON.stringify(body);
    const req=request({hostname:'127.0.0.1',port,path,method,headers:{Host:'phone.example',Origin:'https://phone.example',...(payload?{'Content-Type':'application/json','Content-Length':Buffer.byteLength(payload)}:{}),...(cookie?{Cookie:cookie}:{})}},res=>{
      let raw='';
      res.on('data',chunk=>{raw+=chunk});
      res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,body:JSON.parse(raw)}));
    });
    req.on('error',reject);
    req.end(payload);
  });
}
try{
  let ready=false;
  for(let attempt=0;attempt<80;attempt++){
    if(child.exitCode!==null)throw Error(`Server exited early: ${diagnostics}`);
    try{ready=(await fetch(local)).status===200;if(ready)break}catch{}
    await delay(100);
  }
  assert.ok(ready,'Server did not start');
  const health=await fetch(`${local}/api/health`);
  assert.equal(health.status,200);
  const about=await health.json();
  assert.equal(about.ok,true);
  assert.equal(about.name,'agentbridge');
  assert.match(String(about.version),/^\d+\.\d+\.\d+$/);
  const home=await fetch(local);
  const page=await home.text();
  assert.match(page,/Connect this browser/);
  assert.match(page,/inbox-token/);
  const token=readFileSync(join(dir,'token'),'utf8').trim();
  const localHeaders={Authorization:`Bearer ${token}`,Origin:local};
  const proxied=await fetch(`${local}/api/snapshot`,{headers:{Authorization:`Bearer ${token}`,'CF-Connecting-IP':'203.0.113.8'}});
  assert.equal(proxied.status,401,'loopback plus proxy headers is not local access');
  const pairing=await fetch(`${local}/api/pairing-code`,{method:'POST',headers:localHeaders});
  assert.equal(pairing.status,200);
  const data=await pairing.json();
  const link=new URL(data.phoneUrl);
  assert.equal(link.origin,'https://phone.example');
  assert.equal(link.hash,`#pair=${data.code}`);
  assert.equal(link.search,'');
  assert.equal(data.expiresInSeconds,300);
  assert.match(data.qr,/^data:image\/png;base64,/);
  assert.equal(Buffer.from(data.qr.split(',')[1],'base64').subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  const anonymous=await remote('/api/snapshot');
  assert.equal(anonymous.status,401);
  const paired=await remote('/api/pair','POST',{code:data.code});
  assert.equal(paired.status,200,JSON.stringify(paired.body));
  const cookie=paired.headers['set-cookie'][0];
  assert.match(cookie,/HttpOnly/);
  assert.match(cookie,/SameSite=Strict/);
  assert.match(cookie,/Secure/);
  assert.match(cookie,/__Secure-agentbridge=/);
  assert.match(cookie,/Max-Age=604800/);
  const css=await fetch(`${local}/ui.css`);
  assert.equal(css.status,200);
  assert.match(css.headers.get('content-type')||'',/text\/css/);
  assert.match(css.headers.get('cache-control')||'',/max-age=3600/);
  const manifest=await fetch(`${local}/manifest.webmanifest`);
  assert.equal(manifest.status,200);
  const js=await fetch(`${local}/ui.js`);
  assert.equal(js.status,200);
  const csp=css.headers.get('content-security-policy')||'';
  assert.doesNotMatch(csp,/unsafe-inline/);
  const sessionCookie=cookie.split(';')[0];
  const snapshot=await remote('/api/snapshot','GET',undefined,sessionCookie);
  assert.equal(snapshot.status,200);
  const reused=await remote('/api/pair','POST',{code:data.code});
  assert.equal(reused.status,403);
  let limited=null;
  for(let attempt=0;attempt<8;attempt++){
    limited=await remote('/api/pair','POST',{code:'deadbeefdeadbeefdeadbeef'});
  }
  assert.equal(limited.status,429,'pairing attempts are rate limited');
  const distinct=await new Promise((resolve,reject)=>{
    const payload=JSON.stringify({code:'deadbeefdeadbeefdeadbeef'});
    const req=request({hostname:'127.0.0.1',port,path:'/api/pair',method:'POST',headers:{Host:'phone.example',Origin:'https://phone.example','Content-Type':'application/json','Content-Length':Buffer.byteLength(payload),'CF-Connecting-IP':'198.51.100.10'}},res=>{
      let raw='';res.on('data',chunk=>{raw+=chunk});res.on('end',()=>resolve({status:res.statusCode,body:JSON.parse(raw)}));
    });
    req.on('error',reject);req.end(payload);
  });
  assert.equal(distinct.status,403,'rate limit is per client IP');
  const notifications=await remote('/api/notifications','GET',undefined,sessionCookie);
  assert.equal(notifications.status,200);
  assert.equal(notifications.body.subscribeUrl,`ntfy://ntfy.sh/${topic}?display=AgentBridge`);
  if(process.argv.includes('--ntfy')){
    const test=await remote('/api/notifications/test','POST',{},sessionCookie);
    assert.equal(test.status,200,JSON.stringify(test.body));
    const repeated=await remote('/api/notifications/test','POST',{},sessionCookie);
    assert.equal(repeated.status,429);
    console.log('ntfy accepted a test notification; repeat requests are rate limited.');
  }
  console.log('Pairing smoke passed: QR link, single use, browser cookie, and ntfy subscription link.');
}finally{
  child.kill('SIGTERM');
  await Promise.race([new Promise(resolve=>child.once('exit',resolve)),delay(3000)]);
  if(child.exitCode===null)child.kill('SIGKILL');
  rmSync(dir,{recursive:true,force:true});
}
