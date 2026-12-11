const localHost=/^(127\.0\.0\.1|localhost)$/.test(location.hostname);
const rememberKey='agentbridge-remember-key';
const tokenStore=()=>localHost&&localStorage.getItem(rememberKey)==='1'?localStorage:sessionStorage;
let token=(localHost&&localStorage.getItem(rememberKey)==='1'?localStorage.getItem('agentbridge-token'):sessionStorage.getItem('agentbridge-token'))||'';
let cursor=null,streamAbort=null,reconnectDelay=1000,clockSkew=0,beats={},refreshTimer=null;
let activeTab='inbox',connected=false,seenAuthWarning=false,terminalLoaded=false;
const pageParams=new URLSearchParams(location.search);
let deepLinkRequest=pageParams.get('request');
const deepLinkTerminal=pageParams.get('terminal')==='1';
const $=selector=>document.querySelector(selector);
const el=(tag,text)=>{const node=document.createElement(tag);node.textContent=text;return node};
const div=className=>{const node=document.createElement('div');if(className)node.className=className;return node};
let toastTimer=null;
const notice=(message,tone='')=>{const toast=$('#toast');toast.textContent=message;toast.dataset.tone=tone;toast.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>{toast.hidden=true},6000)};
const button=(label,style,action)=>{const node=el('button',label);if(style)node.className=style;node.onclick=action;return node};

/* ---------- theme ---------- */
const themeKey='agentbridge-theme';
function applyTheme(choice){
  if(!['system','dark','light'].includes(choice))choice='system';
  localStorage.setItem(themeKey,choice);
  const resolved=choice==='system'?(matchMedia('(prefers-color-scheme: light)').matches?'light':'dark'):choice;
  document.documentElement.dataset.theme=resolved;
  const meta=document.querySelector('meta[name=theme-color]');
  if(meta)meta.content=resolved==='light'?'#f7f8fa':'#0b1017';
  document.querySelectorAll('[data-theme-choice]').forEach(node=>node.classList.toggle('active',node.dataset.themeChoice===choice));
}
document.querySelectorAll('[data-theme-choice]').forEach(node=>node.onclick=()=>applyTheme(node.dataset.themeChoice));

/* ---------- tabs ---------- */
const tabs=['inbox','sessions','terminal','settings'];
function showTab(name,{persist=true}={}){
  if(!tabs.includes(name))name='inbox';
  activeTab=name;
  for(const tab of tabs)$(`#view-${tab}`).hidden=tab!==name;
  document.querySelectorAll('.tab').forEach(node=>{const on=node.dataset.tab===name;node.classList.toggle('active',on);if(on)node.setAttribute('aria-current','page');else node.removeAttribute('aria-current')});
  if(persist)localStorage.setItem('agentbridge-tab',name);
  if(name==='terminal'){refreshTerminal();scrollTerminalToBottom()}
  if(name==='settings')refreshDevices();
}
document.querySelectorAll('.tab').forEach(node=>node.onclick=()=>showTab(node.dataset.tab));
$('#go-settings').onclick=()=>showTab('settings');

/* ---------- api + stream ---------- */
async function api(path,method='GET',data){const headers={'Content-Type':'application/json'};if(token)headers.Authorization='Bearer '+token;const response=await fetch(path,{method,headers,body:data===undefined?undefined:JSON.stringify(data)});const value=await response.json().catch(()=>({}));if(!response.ok)throw Error(value.error||`Request failed (${response.status})`);return value}
function scheduleRefresh(){clearTimeout(refreshTimer);refreshTimer=setTimeout(refresh,150)}
function connection(online){$('#connection').textContent=online?'Live':'Reconnecting';document.querySelector('.dot').classList.toggle('bad',!online)}
function handleFrame(frame){let type='message',data='',id=null;for(const line of frame.split('\n')){if(line.startsWith(':'))continue;if(line.startsWith('event:'))type=line.slice(6).trim();else if(line.startsWith('data:'))data+=line.slice(5).trim();else if(line.startsWith('id:'))id=Number(line.slice(3).trim())}if(type==='change'){if(Number.isInteger(id)){if(cursor!==null&&id<=cursor)return;cursor=id}scheduleRefresh()}else if(type==='reset'){cursor=null;scheduleRefresh()}else if(type==='beat'&&data){try{const beat=JSON.parse(data);for(const sid of beat.sessions||[])beats[sid]=beat.time;if(beat.time)clockSkew=Date.now()-Date.parse(beat.time);updateHeartbeats()}catch{}}}
async function connectStream(){
  streamAbort?.abort();
  const controller=new AbortController();streamAbort=controller;
  let retry=true;
  try{
    const headers={Accept:'text/event-stream'};if(token)headers.Authorization='Bearer '+token;
    const response=await fetch(`/api/events${cursor===null?'':`?cursor=${encodeURIComponent(cursor)}`}`,{headers,signal:controller.signal});
    if(response.status===401||response.status===403){
      retry=false;
      connection(false);
      $('#connection').textContent='Disconnected';
      return;
    }
    if(!response.ok||!response.body)throw Error(`Live stream failed (${response.status})`);
    reconnectDelay=1000;connection(true);
    const reader=response.body.getReader(),decoder=new TextDecoder();let buffer='';
    while(true){const {value,done}=await reader.read();if(done)break;buffer+=decoder.decode(value,{stream:true});let boundary;while((boundary=buffer.indexOf('\n\n'))>=0){const frame=buffer.slice(0,boundary);buffer=buffer.slice(boundary+2);handleFrame(frame)}}
  }catch{}
  finally{
    if(streamAbort!==controller||!retry)return;
    connection(false);reconnectDelay=Math.min(15000,reconnectDelay*1.7);setTimeout(()=>{if(streamAbort===controller)connectStream()},reconnectDelay);
  }
}

/* ---------- rendering ---------- */
const timeAgo=iso=>{const time=Date.parse(iso||'');if(Number.isNaN(time))return'';const seconds=Math.max(0,Math.round((Date.now()-clockSkew-time)/1000));if(seconds<10)return'just now';if(seconds<60)return`${seconds}s ago`;const minutes=Math.round(seconds/60);if(minutes<60)return`${minutes}m ago`;const hours=Math.round(minutes/60);if(hours<24)return`${hours}h ago`;return new Date(time).toLocaleDateString()};
const stateChip=state=>{const map={starting:['Starting',''],working:['Working','live'],approval:['Needs approval','warn'],completed:['Completed','ok'],failed:['Failed','bad'],disconnected:['Disconnected','']};const [label,tone]=map[state]||[state,''];return{label,tone}};
function updateTimes(){document.querySelectorAll('time[data-time]').forEach(node=>{node.textContent=timeAgo(node.dataset.time)})}
function updateHeartbeats(){
  document.querySelectorAll('[data-heartbeat]').forEach(node=>{
    const state=node.dataset.healthState;
    if(state==='disconnected'){node.textContent='Connection closed';node.classList.add('stale');return}
    const card=node.closest('[data-session]');
    const iso=beats[card?.dataset.session]||node.dataset.heartbeat;
    const time=Date.parse(iso||'');
    if(!iso||Number.isNaN(time)){node.textContent=state==='failed'?'No recent heartbeat':'Waiting for heartbeat';node.classList.remove('stale');return}
    const age=Math.max(0,Date.now()-clockSkew-time);
    node.textContent=age<2500?'Heartbeat just now':`Heartbeat ${Math.round(age/1000)}s ago`;
    node.classList.toggle('stale',age>25000);
  });
}
function tick(){updateHeartbeats();updateTimes()}
setInterval(tick,1000);

function formatApprovalBody(details){
  const command=Array.isArray(details.command)?details.command.join(' '):details.command;
  const changes=details.changes||details.item?.changes||details.item?.files;
  const parts=[];
  if(command)parts.push(String(command));
  if(Array.isArray(changes)&&changes.length){
    parts.push(changes.map(change=>{
      if(typeof change==='string')return change;
      const path=change.path||change.file||change.filename||change.to||'file';
      const kind=change.kind||change.type||change.status||'change';
      const diff=change.diff||change.patch||change.content||change.unifiedDiff||'';
      return `${kind} ${path}${diff?`\n${diff}`:''}`;
    }).join('\n\n'));
  }else if(typeof changes==='string'&&changes)parts.push(changes);
  const grant=details.grantRoot||details.grant_root;
  if(grant)parts.push(`Write root: ${grant}`);
  const complete=Boolean(command||(Array.isArray(changes)&&changes.length)||typeof changes==='string');
  return {text:parts.length?parts.join('\n\n'):JSON.stringify(details,null,2),complete};
}
function codeBlock(text){
  const pre=el('pre','');
  for(const line of String(text).split('\n')){
    const span=el('span',line||' ');
    span.className='code-line'+(line.startsWith('+')&&!line.startsWith('+++')?' diff-add':line.startsWith('-')&&!line.startsWith('---')?' diff-del':'');
    pre.append(span);
  }
  return pre;
}
function renderRequest(request,session){
  const card=el('article','');card.className='card approval';
  const question=request.method==='item/tool/requestUserInput';
  const opencode=request.method==='opencode/permission';
  const knownApproval=request.method==='item/commandExecution/requestApproval'||request.method==='item/fileChange/requestApproval';
  const unsupported=!question&&!opencode&&!knownApproval;
  const title=question?'Agent question':opencode?'OpenCode permission':request.method==='item/commandExecution/requestApproval'?'Command approval':request.method==='item/fileChange/requestApproval'?'File change approval':'Unsupported request';
  card.dataset.request=request.id;
  const head=div('spread');
  const label=el('span',title);label.className='chip warn';head.append(label);
  const time=el('time','');time.dataset.time=request.time;head.append(time);
  card.append(head);
  if(session){
    const context=div('meta');
    const provider=el('span',session.provider||'codex');provider.className=`provider ${session.provider||'codex'}`;
    context.append(provider,el('span',session.cwd||''));
    card.append(context);
  }
  if(request.state==='unknown'){
    card.classList.add('unknown');
    card.append(el('h3','Outcome unknown'),el('p','The companion stopped or lost the agent connection while this decision was being sent. Check the agent session before starting another task.'));
    card.lastChild.className='warn-text';
    return card;
  }
  const details=request.detail||{};
  if(opencode){
    card.append(el('p',details.message||`Action: ${details.action||'Permission requested'}`));
    if(details.resources?.length){const pre=el('pre','');pre.textContent=details.resources.join('\n');card.append(pre)}
  }else if(question){
    for(const item of details.questions||[]){
      card.append(el('p',item.header||item.question||'Agent question'));
      const field=el('textarea','');field.dataset.answer=item.id;field.placeholder=item.question||'Type your answer';
      field.value=sessionStorage.getItem(`answer-${request.id}-${item.id}`)||'';
      field.oninput=()=>sessionStorage.setItem(`answer-${request.id}-${item.id}`,field.value);
      card.append(field);
    }
  }else{
    if(unsupported){
      const method=el('p',request.method);method.className='warn-text';card.append(method);
    }
    if(details.reason)card.append(el('p',details.reason));
    const body=formatApprovalBody(details);
    card.append(codeBlock(body.text));
    if(!unsupported&&!body.complete){
      const missing=el('p','The agent did not attach the full command or diff to this request. Inspect the laptop session before approving.');
      missing.className='warn-text';card.append(missing);
    }
    if(details.cwd&&details.cwd!==session?.cwd)card.append(el('small',details.cwd));
  }
  card.append(el('p',unsupported?'This method is not a known approval request. Dismiss it to send JSON-RPC -32601 to the agent.':'Review the request before responding.'));
  card.lastChild.className='hint';
  const actions=el('div','');actions.className='actions';
  if(question){
    actions.append(button('Send answer','',()=>{
      const answers={};card.querySelectorAll('[data-answer]').forEach(field=>answers[field.dataset.answer]={answers:[field.value]});
      if(Object.values(answers).some(value=>!value.answers[0].trim()))return notice('Answer each question before sending.','warn');
      answerRequest(request,'answer',answers);
    }));
  }else if(unsupported){
    actions.append(button('Dismiss','danger',()=>answerRequest(request,'deny')));
  }else{
    for(const choice of ['deny','approve'])actions.append(button(choice==='approve'?'Approve once':'Deny',choice==='deny'?'danger':'',()=>answerRequest(request,choice)));
  }
  card.append(actions);
  return card;
}
async function answerRequest(request,decision,answers){
  const buttons=document.querySelectorAll(`[data-request="${request.id}"] button`);
  buttons.forEach(node=>node.disabled=true);
  try{await api(`/api/requests/${request.id}/decision`,'POST',{decision,...(answers?{answers}:{})});notice('Decision sent. Waiting for the agent to continue.','');await refresh()}
  catch(error){notice(error.message,'bad');buttons.forEach(node=>node.disabled=false)}
}
function renderSession(session){
  const card=el('article','');card.className=`card session ${session.state}`;card.dataset.session=session.id;
  const state=stateChip(session.state);
  const head=div('spread');
  const left=div('row');
  left.append(el('span',session.provider||'codex'));
  left.lastChild.className=`provider ${session.provider||'codex'}`;
  const chip=el('span',state.label);chip.className=`chip ${state.tone}`;left.append(chip);
  const time=el('time','');time.dataset.time=session.updated;head.append(left,time);
  card.append(head,el('p',session.cwd));card.lastChild.className='path';
  const meta=div('meta');
  const health=el('small','');health.className='health';health.dataset.heartbeat=session.heartbeat||'';health.dataset.healthState=session.state;
  meta.append(health);
  if(session.state!=='disconnected'){
    meta.append(button('Stop','ghost small',async()=>{
      try{await api(`/api/sessions/${session.id}/stop`,'POST',{});notice('Session stop requested.');await refresh()}
      catch(error){notice(error.message,'bad')}
    }));
  }
  card.append(meta);
  if(session.state==='completed'||session.state==='failed'){
    const draft=document.createElement('input');
    draft.type='text';draft.placeholder='Send a follow-up';draft.value=sessionStorage.getItem(`draft-${session.id}`)||'';
    draft.oninput=()=>sessionStorage.setItem(`draft-${session.id}`,draft.value);
    const send=button('Continue','secondary small',async()=>{
      if(!draft.value.trim())return;
      send.disabled=true;
      try{await api(`/api/sessions/${session.id}/turn`,'POST',{prompt:draft.value});sessionStorage.removeItem(`draft-${session.id}`);notice('Follow-up sent.');await refresh()}
      catch(error){notice(error.message,'bad');send.disabled=false}
    });
    const row=div('draft');row.append(draft,send);card.append(row);
  }
  return card;
}
function renderEvents(events){
  const wrap=div('activity');
  if(!events.length){const empty=div('empty');empty.append(el('strong','No activity yet'),el('span','Start a task. Approvals, replies, and session state will list here.'));return empty}
  for(const item of events){
    const row=div('activity-item');row.dataset.kind=item.kind;
    row.append(el('span',''));
    row.lastChild.className='kind';
    const body=el('div','');body.className='body';body.append(el('b',(item.kind||'event').replace(/^item\//,'').replace(/[\/_]/g,' ')),document.createTextNode(item.detail));row.append(body);
    const time=el('time','');time.dataset.time=item.time;row.append(time);
    wrap.append(row);
  }
  return wrap;
}
function emptyState(title,detail,action){
  const node=div('empty');
  node.append(el('strong',title),el('span',detail));
  if(action)node.append(button(action.label,action.style||'secondary small',action.onClick));
  return node;
}

async function refresh(){
  try{
    const snapshot=await api('/api/snapshot');
    connected=true;seenAuthWarning=false;$('#inbox-connect').hidden=true;sessionStorage.removeItem('agentbridge-warned');
    if(typeof snapshot.cursor==='number')cursor=Math.max(cursor??0,snapshot.cursor);
    if(snapshot.serverTime)clockSkew=Date.now()-Date.parse(snapshot.serverTime);
    const focus=document.activeElement;
    const editingRequests=!!focus?.closest('#requests');
    const editingSessions=!!focus?.closest('#sessions');
    const pending=snapshot.requests||[];
    $('#approval-count').textContent=pending.length?`${pending.length} pending`:'';
    const badge=$('#tab-inbox-badge');badge.hidden=!pending.length;badge.textContent=pending.length>9?'9+':String(pending.length);badge.classList.toggle('bad',pending.some(request=>request.state==='unknown'));
    if(!editingRequests){
      const requests=$('#requests'),sessionById=new Map((snapshot.sessions||[]).map(session=>[session.id,session]));
      requests.replaceChildren();
      if(!pending.length)requests.append(emptyState('Inbox is clear','When an agent needs a command, file change, or answer, it lands here.'));
      for(const item of pending)requests.append(renderRequest(item,sessionById.get(item.session_id)));
    }
    if(!editingSessions){
      const sessions=$('#sessions'),items=snapshot.sessions||[];
      sessions.replaceChildren();
      if(!items.length)sessions.append(emptyState('No agent sessions','Start Codex or OpenCode from this phone, or launch an interactive CLI on the laptop.',{label:'+ New task',style:'small',onClick:()=>$('#task-dialog').showModal()}));
      for(const session of items)sessions.append(renderSession(session));
    }
    $('#events').replaceChildren(renderEvents((snapshot.events||[]).slice(-40).reverse()));
    tick();
    if(activeTab==='settings')refreshDevices();
    if(deepLinkRequest){
      const card=document.querySelector(`[data-request="${CSS.escape(deepLinkRequest)}"]`);
      if(card){showTab('inbox',{persist:false});card.scrollIntoView({block:'center',behavior:'smooth'});deepLinkRequest=null}
    }
  }catch(error){
    connected=false;
    if(/Unauthorized/i.test(error.message)){
      $('#inbox-connect').hidden=false;
      if(!token&&!pairingHash&&activeTab!=='settings'&&!seenAuthWarning&&!sessionStorage.getItem('agentbridge-warned')){
        seenAuthWarning=true;sessionStorage.setItem('agentbridge-warned','1');showTab('settings');
        notice('This browser is not connected. Enter the laptop key or pair this phone.','warn');
      }
    }else notice(error.message,'bad');
  }
}

/* ---------- terminal ---------- */
function scrollTerminalToBottom(){const view=$('#terminal-view');view.scrollTop=view.scrollHeight}
async function refreshTerminal(){
  try{
    const view=await api('/api/terminal');
    const badge=$('#terminal-status');
    badge.textContent=view.available?'Live':'Unavailable';
    badge.className=`chip ${view.available?'live':''}`;
    $('#terminal-agent').textContent=view.label||'Agent CLI';
    $('#terminal-agent').className=`provider ${view.agent||'custom'}`;
    $('#terminal-session').textContent=view.session?`tmux · ${view.session}`:'';
    if(view.available){
      const pre=$('#terminal-view');
      const nearBottom=pre.scrollTop+pre.clientHeight>=pre.scrollHeight-48;
      const previousTop=pre.scrollTop;
      pre.textContent=view.text||`(${view.label||'Agent'} is running; no output yet)`;
      if(!terminalLoaded||nearBottom)scrollTerminalToBottom();
      else pre.scrollTop=previousTop;
      terminalLoaded=true;
    }
  }catch{
    const badge=$('#terminal-status');badge.textContent='Connect AgentBridge to view';badge.className='chip';
  }
}
$('#terminal-form').onsubmit=async event=>{
  event.preventDefault();
  const input=$('#terminal-input');
  if(!input.value)return;
  try{await api('/api/terminal/input','POST',{text:input.value});input.value='';await api('/api/terminal/key','POST',{key:'Enter'});setTimeout(refreshTerminal,250)}
  catch(error){notice(error.message,'bad')}
};
document.querySelectorAll('[data-terminal-key]').forEach(node=>node.onclick=async()=>{
  try{await api('/api/terminal/key','POST',{key:node.dataset.terminalKey});setTimeout(refreshTerminal,250)}
  catch(error){notice(error.message,'bad')}
});
setInterval(()=>{if(activeTab==='terminal'&&document.visibilityState==='visible')refreshTerminal()},1500);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&activeTab==='terminal')refreshTerminal()});

/* ---------- pairing + notifications + settings ---------- */
const pairingHash=new URLSearchParams(location.hash.slice(1)).get('pair');
if(pairingHash)history.replaceState(null,'',location.pathname+location.search);
async function showNotificationLink(){
  try{
    const result=await api('/api/notifications');
    const link=$('#subscribe-ntfy');link.hidden=!result.subscribeUrl;
    $('#test-notification').hidden=!result.subscribeUrl;
    if(result.subscribeUrl)link.href=result.subscribeUrl;
  }catch{$('#subscribe-ntfy').hidden=true;$('#test-notification').hidden=true}
}
$('#test-notification').onclick=async()=>{
  const node=$('#test-notification');node.disabled=true;
  try{await api('/api/notifications/test','POST',{});notice('ntfy accepted the test alert. Check your phone.')}
  catch(error){notice(error.message,'bad')}
  finally{node.disabled=false}
};
async function refreshDevices(){
  if(!connected){$('#devices').replaceChildren(el('small','Connect to load paired devices.'));return}
  try{
    const devices=await api('/api/devices');
    const wrap=$('#devices');wrap.replaceChildren();
    if(!devices.length){wrap.append(el('small','No paired devices yet.'));return}
    for(const device of devices){
      const row=div('device');
      const info=el('div','');
      const seen=device.last_seen?` · seen ${new Date(device.last_seen).toLocaleString()}`:'';
      info.append(el('div',device.revoked?'Revoked':'Active'),el('code',''));info.lastChild.textContent=`${device.id.slice(0,8)} · ${new Date(device.created).toLocaleDateString()}${seen}`;
      row.append(info);
      if(!device.revoked&&token)row.append(button('Revoke','danger small',async()=>{
        try{await api(`/api/devices/${device.id}/revoke`,'POST',{});notice('Device revoked.');refreshDevices()}
        catch(error){notice(error.message,'bad')}
      }));
      wrap.append(row);
    }
  }catch{ $('#devices').replaceChildren(el('small','Paired devices require an authenticated connection.')) }
}
async function pairFromLink(){
  if(!pairingHash)return;
  try{
    await api('/api/pair','POST',{code:pairingHash});
    cursor=null;connectStream();await refresh();await showNotificationLink();
    showTab('inbox');notice('This phone is paired. Enable notifications in Settings if you use ntfy.')
  }catch(error){notice(`Pairing failed: ${error.message}. Ask the laptop for a fresh QR code.`,'bad')}
}
$('#token').value=token;
if($('#inbox-token'))$('#inbox-token').value=token;
$('#remember-key-row').hidden=!localHost;
$('#remember-key').checked=localHost&&localStorage.getItem(rememberKey)==='1';
function updatePairingVisibility(){$('#pair-code').hidden=!token}
updatePairingVisibility();
function applyLaptopKey(value){
  token=String(value||'').trim();
  $('#token').value=token;
  if($('#inbox-token'))$('#inbox-token').value=token;
  const remember=localHost&&$('#remember-key').checked;
  localStorage.setItem(rememberKey,remember?'1':'0');
  sessionStorage.removeItem('agentbridge-token');
  localStorage.removeItem('agentbridge-token');
  tokenStore().setItem('agentbridge-token',token);
  sessionStorage.removeItem('agentbridge-warned');
  updatePairingVisibility();cursor=null;connectStream();refresh();
}
$('#connect').onclick=()=>applyLaptopKey($('#token').value);
$('#inbox-connect-btn').onclick=()=>applyLaptopKey($('#inbox-token').value||$('#token').value);
$('#inbox-token').addEventListener('keydown',event=>{if(event.key==='Enter'){event.preventDefault();applyLaptopKey($('#inbox-token').value)}});
$('#forget').onclick=()=>{
  sessionStorage.removeItem('agentbridge-token');
  localStorage.removeItem('agentbridge-token');
  localStorage.removeItem(rememberKey);
  $('#remember-key').checked=false;
  token='';$('#token').value='';if($('#inbox-token'))$('#inbox-token').value='';updatePairingVisibility();notice('Key removed from this browser.');
};
$('#pair-code').onclick=async()=>{
  try{
    const result=await api('/api/pairing-code','POST',{});
    const qr=$('#pair-qr');qr.hidden=!result.qr;if(result.qr)qr.src=result.qr;
    $('#pair-result').textContent=result.qr?`Scan this with your phone camera within 5 minutes. The code can pair one browser. Manual code: ${result.code}`:`Phone URL unavailable. Run agentbridge remote, or save a Tailscale URL with agentbridge setup. Manual code: ${result.code}`;
  }catch(error){notice(error.message,'bad')}
};
$('#pair').onclick=async()=>{
  try{await api('/api/pair','POST',{code:$('#code').value.trim()});cursor=null;connectStream();await refresh();await showNotificationLink();notice('This browser is paired.')}
  catch(error){notice(error.message,'bad')}
};
$('#new-session').onclick=()=>$('#task-dialog').showModal();
document.querySelectorAll('[data-close]').forEach(node=>node.onclick=()=>$('#task-dialog').close());
$('#task-form').onsubmit=async event=>{
  event.preventDefault();
  const start=$('#start');start.disabled=true;
  try{
    await api('/api/sessions','POST',{provider:$('#provider').value,cwd:$('#cwd').value,prompt:$('#prompt').value});
    $('#task-dialog').close();$('#prompt').value='';notice('Task started.');showTab('sessions');await refresh();
  }catch(error){notice(error.message,'bad')}
  finally{start.disabled=false}
};

async function loadAbout(){
  try{
    const health=await fetch('/api/health').then(response=>response.json());
    const footer=$('#app-version');
    if(footer&&health.version)footer.textContent=`AgentBridge ${health.version} · agents, credentials, and data stay on the laptop.`;
  }catch{}
}

/* ---------- boot ---------- */
applyTheme(localStorage.getItem(themeKey)||'system');
loadAbout();
matchMedia('(prefers-color-scheme: light)').addEventListener('change',()=>{if((localStorage.getItem(themeKey)||'system')==='system')applyTheme('system')});
showTab(deepLinkTerminal?'terminal':(localStorage.getItem('agentbridge-tab')||'inbox'),{persist:false});
if(pairingHash)pairFromLink();
else{refresh();showNotificationLink()}
connectStream();
setInterval(refresh,30000);
