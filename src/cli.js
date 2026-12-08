import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { commandExists, cloudflaredHint, findCloudflared, isWindows, platformName } from './platform.js';
import { spawnSync } from 'node:child_process';
import readline from 'node:readline';

const dir=process.env.AGENTBRIDGE_STATE_DIR||join(homedir(),'.agentbridge');
mkdirSync(dir,{recursive:true,mode:0o700});
const file=join(dir,'config.json');
let config={};
try{if(existsSync(file))config=JSON.parse(readFileSync(file,'utf8'))}catch{config={}}
const cmd=process.argv[2]||'help';
function readHidden(prompt){
  if(!process.stdin.isTTY)throw Error('Setting a local key requires an interactive terminal');
  return new Promise((resolve,reject)=>{
    let value='';
    process.stdout.write(prompt);
    readline.emitKeypressEvents(process.stdin);
    process.stdin.setRawMode(true);
    process.stdin.resume();
    function finish(error){
      process.stdin.off('keypress',onKey);
      process.stdin.setRawMode(false);
      process.stdin.pause();
      process.stdout.write('\n');
      error?reject(error):resolve(value);
    }
    function onKey(character,key){
      if(key?.ctrl&&key.name==='c')return finish(Error('Cancelled'));
      if(key?.name==='return'||key?.name==='enter')return finish();
      if(key?.name==='backspace'){
        if(value){value=value.slice(0,-1);process.stdout.write('\b \b')}
        return;
      }
      if(character&&/^[\x20-\x7e]+$/.test(character)){
        const room=128-value.length;
        const addition=character.slice(0,room);
        value+=addition;
        process.stdout.write('*'.repeat(addition.length));
      }
    }
    process.stdin.on('keypress',onKey);
  });
}
function commandVersion(command, args=['--version']){
  const result=spawnSync(command,args,{encoding:'utf8',timeout:4000});
  const text=`${result.stdout||''}${result.stderr||''}`.trim().split('\n')[0];
  return text?text.slice(0,120):'';
}
if(cmd==='setup'){
  const args=process.argv.slice(3);
  const setLocalKey=args.includes('--local-key');
  const urlArg=args.filter(arg=>arg!=='--local-key');
  if(urlArg.length>1)throw Error('Provide at most one phone URL');
  const phoneOrigin=urlArg[0]?new URL(urlArg[0]).origin:null;
  if(setLocalKey){
    const key=await readHidden('New local key (20–128 characters, or a long passphrase): ');
    if(key.length<20||key!==key.trim())throw Error('Use at least 20 printable characters with no leading or trailing spaces');
    const confirmation=await readHidden('Confirm local key: ');
    if(key!==confirmation)throw Error('Local keys did not match');
    writeFileSync(join(dir,'token'),key,{mode:0o600});
    config.localKeyCustomized=true;
    console.log('Local key saved. Restart AgentBridge to use it.');
  }
  config.ntfyTopic ||= 'agentbridge-'+randomBytes(20).toString('hex');
  if(phoneOrigin)config.publicUrl=phoneOrigin;
  writeFileSync(file,JSON.stringify(config,null,2),{mode:0o600});
  console.log('Subscribe to this topic in the ntfy phone app:',config.ntfyTopic);
  if(config.publicUrl)console.log('Phone dashboard:',config.publicUrl);
  else console.log('After Tailscale Serve is configured, run: npm run setup -- https://your-device.your-tailnet.ts.net');
}else if(cmd==='doctor'){
  console.log('platform','',platformName(),`(Node ${process.version})`);
  for(const name of ['codex','opencode','claude','gemini','aider','tmux']){
    let state=commandExists(name)?'available':'missing';
    if(!commandExists(name)&&name==='tmux'&&isWindows)state+=' (interactive mirror needs WSL)';
    else if(commandExists(name)){
      const version=commandVersion(name,name==='tmux'?['-V']:['--version']);
      if(version)state+=` ${version}`;
    }
    console.log(name.padEnd(10),state);
  }
  const tunnel=findCloudflared(fileURLToPath(new URL('..',import.meta.url)));
  console.log('cloudflared',tunnel||'missing');
  if(tunnel){
    const version=commandVersion(tunnel);
    if(version)console.log('           ',version);
  }
  if(!tunnel)console.log(cloudflaredHint());
  console.log('Tailscale ',commandExists('tailscale')?'available':'not installed here (optional)');
  console.log('ntfy topic',config.ntfyTopic?'configured':'missing');
  console.log('phone URL ',config.publicUrl||'missing');
  if(isWindows)console.log('note      ','＋ New task works natively; the live CLI mirror needs tmux, so run it inside WSL.');
}else console.log('Commands: npm run setup [-- URL] [--local-key], npm run doctor, npm start, npm run remote');
