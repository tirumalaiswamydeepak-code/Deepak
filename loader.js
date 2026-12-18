(async function(){
'use strict';
const APP='deepak-hdd-engineering', BASE='3.2.0', KEY='deepakHDD_update_state_v1', MAX=2000000;
const b64bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const decode=s=>new TextDecoder('utf-8',{fatal:true}).decode(b64bytes(s));
const encode=s=>new TextEncoder().encode(s);
const hex=a=>Array.from(new Uint8Array(a),x=>x.toString(16).padStart(2,'0')).join('');
const sha=async a=>hex(await crypto.subtle.digest('SHA-256',a));
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const validVersion=v=>typeof v==='string'&&/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(v)&&v.split('.').every(n=>String(+n)===n);
const cmp=(a,b)=>{let x=a.split('.').map(Number),y=b.split('.').map(Number);return x[0]-y[0]||x[1]-y[1]||x[2]-y[2]};
const empty=()=>({format:1,rev:0,publicKey:null,url:'',current:null,previous:null,canRollback:false,highest:BASE,highestHash:null,backup:null,history:[]});
let state=empty(),raw=null,storageError='',bootWarning='',running=BASE,pending=null, busy=false, panel=null, msg='', failed=false;
const safe=new URL(location.href).searchParams.get('hdd-safe')==='1';
function read(){
  const v=localStorage.getItem(KEY);
  if(v===null)return {value:empty(),raw:null};
  const o=JSON.parse(v);
  if(o?.format!==1||!validVersion(o.highest)||cmp(o.highest,BASE)<0||!Number.isInteger(o.rev)||!Array.isArray(o.history)||typeof o.url!=='string')throw Error('Update state is unreadable. No stored update was executed.');
  return {value:o,raw:v};
}
try{const r=read();state=r.value;raw=r.raw}catch(e){storageError=e.message}
function write(next){
  if(storageError)throw Error('Update storage unavailable: '+storageError);
  if(localStorage.getItem(KEY)!==raw)throw Error('Update state changed in another tab. Reload this application before continuing.');
  next.rev=state.rev+1;
  const data=JSON.stringify(next);
  localStorage.setItem(KEY,data);
  raw=data;state=next;
}
function addHistory(next,action,version,notes=''){
  next.history=[{at:new Date().toISOString(),action,version,notes},...state.history].slice(0,30);
  return next;
}
async function importKey(pem){
  if(!crypto?.subtle)throw Error('Secure cryptography is unavailable in this browser. Open via HTTPS or a supported desktop browser.');
  if(typeof pem!=='string'||pem.length>5000||!/^-----BEGIN PUBLIC KEY-----[\s\S]+-----END PUBLIC KEY-----\s*$/.test(pem.trim()))throw Error('Select a PEM public key, not a private key.');
  const spki=b64bytes(pem.replace(/-----BEGIN PUBLIC KEY-----|-----END PUBLIC KEY-----|\s/g,''));
  const key=await crypto.subtle.importKey('spki',spki,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
  if(key.algorithm.modulusLength<3072)throw Error('Use an RSA public key of at least 3072 bits.');
  return {key,fingerprint:await sha(spki)};
}
function signedText(p){return [APP,'1',p.version,String(p.projectSchema),p.sha256,p.date,p.notes64].join('\n')}
async function verify(p,pem){
  if(!p||p.app!==APP||p.format!==1||p.projectSchema!==1||!validVersion(p.version)||cmp(p.version,BASE)<=0||typeof p.sha256!=='string'||! /^[0-9a-f]{64}$/.test(p.sha256)||typeof p.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(p.date)||typeof p.notes64!=='string'||p.notes64.length>16000||typeof p.payload!=='string'||p.payload.length>MAX||typeof p.signature!=='string'||p.signature.length>1500)throw Error('Unsupported or invalid HDD update package.');
  if(!pem)throw Error('No release public key is configured. Set a trusted public key first.');
  const {key}=await importKey(pem);
  if(!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,b64bytes(p.signature),encode(signedText(p))))throw Error('Release signature is invalid. Nothing was installed.');
  const bytes=b64bytes(p.payload);
  if(await sha(bytes)!==p.sha256)throw Error('Release checksum does not match. Nothing was installed.');
  const html=decode(p.payload);
  if(!html.startsWith('<!DOCTYPE html>')||!html.includes('HDDProjectBridge')||!html.includes('HDDUpdater')||!html.includes('hdd-engine-version:'+p.version))throw Error('Release engine does not match the declared version or update interface.');
  return {html,notes:decode(p.notes64)};
}
function download(name,data){
  const a=document.createElement('a'),url=URL.createObjectURL(new Blob([data],{type:'application/json'}));
  a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),3000);
}
function snapshot(){if(!window.HDDProjectBridge?.healthy())throw Error('Project engine is not ready. Export a project backup and use recovery mode.');return window.HDDProjectBridge.snapshot()}
function restart(){location.href=location.href.split('?')[0].split('#')[0];}
function action(fn){return async()=>{if(busy)return;busy=true;msg='Working…';failed=false;paint();try{await fn()}catch(e){msg=e.message;failed=true}finally{busy=false;paint()}}}
function paint(){if(!panel||!panel.isConnected)return;
  const current=state.current?.version||BASE,prior=state.previous?.version||BASE;
  panel.innerHTML='<div class="card"><h2>Installed release</h2><div class="kpis"><p style="font-size:30px;font-weight:700;margin:0">V'+esc(running)+'</p></div><p>Stored release: V'+esc(current)+' · Project data schema: 1</p><p class="muted">The engineering calculations are carried forward from Recovery R2. Preliminary engineering only; not independently certified.</p>'+(safe?'<p><b>Safe mode:</b> embedded V3.2.0 is running instead of the stored release.</p>':'')+(bootWarning?'<p role="alert">'+esc(bootWarning)+'</p>':'')+(storageError?'<p role="alert">'+esc(storageError)+'</p>':'')+'</div>'+
  '<div class="card"><h2>Project protection</h2><p>Export all current projects and custom pipe catalogue before updating. Each install also saves one automatic pre-update snapshot. Rollback changes the engine only; it does not overwrite your current projects.</p><div class="toolbar"><button class="btn" data-a="backup">Export current backup</button><button class="btn" data-a="oldbackup" '+(!state.backup?'disabled':'')+'>Export pre-update backup</button></div></div>'+
  '<div class="card"><h2>Release source</h2><p>Updates are accepted only after signature and SHA-256 verification against your enrolled release public key. Never import an untrusted key.</p><label>Public key</label><p id="hdd-key-status">'+(state.publicKey?'Enrolled — '+esc(state.fingerprint):'Not configured. Signed release installation is disabled.')+'</p><input type="file" id="hdd-key-file" accept=".pem,.pub,text/plain" '+(state.publicKey?'disabled':'')+'><label for="hdd-feed" style="display:block;margin-top:12px">HTTPS release JSON URL (optional)</label><input id="hdd-feed" type="url" placeholder="https://your-release-host/latest.hddrelease.json" value="'+esc(state.url)+'" style="width:100%"><div class="toolbar"><button class="btn" data-a="saveurl">Save release URL</button><button class="btn primary" data-a="check" '+(!state.publicKey||!state.url?'disabled':'')+'>Check for updates</button></div><p class="muted">No feed is provided until you publish and configure one. The host must allow cross-origin requests when needed. Project data is never included in the request.</p></div>'+
  '<div class="card"><h2>Install offline release</h2><p>Select a signed .hddrelease.json file generated by the release publisher. No arbitrary HTML installation.</p><input type="file" id="hdd-package" accept=".json,application/json" '+(!state.publicKey?'disabled':'')+'>'+(pending?'<div style="border:1px solid #b9c9d3;padding:12px;margin-top:12px"><b>Verified candidate V'+esc(pending.pkg.version)+'</b><p>'+esc(pending.notes)+'</p><p>SHA-256: <code style="overflow-wrap:anywhere">'+esc(pending.pkg.sha256)+'</code></p><button class="btn primary" data-a="install">Install verified update & reload</button> <button class="btn" data-a="cancel">Cancel</button></div>':'')+'</div>'+
  '<div class="card"><h2>Recovery & rollback</h2><p>Previous release: '+(state.canRollback?'V'+esc(prior):'Not available')+'</p><div class="toolbar"><button class="btn" data-a="rollback" '+(!state.canRollback?'disabled':'')+'>Rollback to previous release</button><button class="btn" data-a="safe">'+(safe?'Exit safe mode':'Open embedded safe mode')+'</button></div><p class="muted">Safe mode can also be opened by adding ?hdd-safe=1 to the app URL. Keep an external JSON backup.</p></div>'+
  '<div class="card"><h2>Release history</h2><div class="tablewrap"><table><thead><tr><th>Date (UTC)</th><th>Action</th><th>Version</th><th>Notes</th></tr></thead><tbody>'+state.history.concat([{at:'2026-12-18',action:'Initial baseline',version:BASE,notes:'Recovery R2 engine + signed-release infrastructure'}]).map(x=>'<tr><td>'+esc(x.at)+'</td><td>'+esc(x.action)+'</td><td>'+esc(x.version)+'</td><td>'+esc(x.notes)+'</td></tr>').join('')+'</tbody></table></div></div>';
  const status=document.createElement('div');status.id='hdd-update-message';status.setAttribute('role','status');status.className='card';status.style.borderLeft='4px solid '+(failed?'#b44d37':'#26816d'); status.textContent=msg||'Ready. No update is installed without confirmation.';panel.prepend(status);
  const button=(a,fn)=>{const b=panel.querySelector('[data-a="'+a+'"]');if(b)b.onclick=action(fn)};
  if(busy){panel.querySelectorAll('input,button').forEach(e=>e.disabled=true);return}
  button('backup',()=>{download('HDD-all-projects-backup.json',JSON.stringify(snapshot(),null,2));msg='Backup download requested.'});
  button('oldbackup',()=>{if(!state.backup)throw Error('No stored backup.');download('HDD-pre-update-backup.json',JSON.stringify(state.backup,null,2));msg='Pre-update backup download requested.'});
  // Capture input before action() repaints the panel.
  const urlField=panel.querySelector('#hdd-feed');urlField.oninput=()=>{draftURL=urlField.value};
  button('saveurl',()=>{let v=(draftURL??state.url).trim();if(v){let u=new URL(v);if(u.protocol!=='https:'||u.username||u.password||u.hash)throw Error('Use an HTTPS URL without credentials or fragment.');v=u.href}write({...state,url:v});draftURL=null;msg=v?'Release source saved.':'Release source cleared.'});
  button('check',async()=>{pending=null;let ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),15000);try{let r=await fetch(state.url,{credentials:'omit',cache:'no-store',redirect:'error',signal:ctl.signal,referrerPolicy:'no-referrer'});if(!r.ok)throw Error('Release host returned HTTP '+r.status);const reader=r.body.getReader();let parts=[],len=0;while(true){let {done,value}=await reader.read();if(done)break;len+=value.length;if(len>MAX+30000){await reader.cancel();throw Error('Release exceeds supported size.')}parts.push(value)}let bytes=new Uint8Array(len),o=0;for(let a of parts){bytes.set(a,o);o+=a.length}await inspect(JSON.parse(new TextDecoder().decode(bytes)))}finally{clearTimeout(timer)}});
  button('install',async()=>{if(!pending)throw Error('Select an update.');const p=pending.pkg,v=await verify(p,state.publicKey);allowNew(p);if(!confirm('Install verified V'+p.version+'? A project snapshot will be stored; the app will reload.')){msg='Installation cancelled.';return}window.HDDProjectBridge.flush();const next=addHistory({...state,previous:state.current,current:p,canRollback:true,highest:p.version,highestHash:p.sha256,backup:snapshot()},'Installed',p.version,v.notes);write(next);pending=null;msg='Installed. Reloading…';restart()});
  button('cancel',()=>{pending=null;msg='Candidate discarded.'});
  button('rollback',()=>{if(!state.canRollback)throw Error('No previous release.');if(!confirm('Rollback engine to V'+prior+'? Current projects are not replaced.')){msg='Rollback cancelled.';return}write(addHistory({...state,current:state.previous,previous:null,canRollback:false},'Rolled back',prior));restart()});
  button('safe',()=>{if(safe)restart();else location.href=location.href.split('?')[0].split('#')[0]+'?hdd-safe=1'});
  panel.querySelector('#hdd-key-file').onchange=e=>{let f=e.target.files[0];if(!f)return;action(async()=>{if(f.size>5000)throw Error('Public key too large.');let pem=(await f.text()).trim(),{fingerprint}=await importKey(pem);let typed=prompt('Compare this SHA-256 fingerprint with the release publisher through a trusted channel. Enter the final 12 characters to enroll:\n'+fingerprint);if(typed!==fingerprint.slice(-12))throw Error('Fingerprint confirmation failed. Key not enrolled.');if(state.publicKey)throw Error('Key already enrolled.');write(addHistory({...state,publicKey:pem,fingerprint},'Public key enrolled',running,fingerprint));msg='Release public key enrolled.'})()};
  panel.querySelector('#hdd-package').onchange=e=>{let f=e.target.files[0];if(!f)return;action(async()=>{pending=null;if(f.size>MAX+30000)throw Error('Release file too large.');await inspect(JSON.parse(await f.text()))})()};
}
let draftURL=null;
function allowNew(p){const current=state.current?.version||BASE;if(cmp(p.version,current)<=0)throw Error('Release is not newer than the installed version.');if(cmp(p.version,state.highest)<0||cmp(p.version,state.highest)===0&&p.sha256!==state.highestHash)throw Error('Downgrade or conflicting release blocked.');}
async function inspect(p){const v=await verify(p,state.publicKey);allowNew(p);pending={pkg:p,notes:v.notes};msg='Signature and checksum verified. Review the release before installing.'}
window.HDDUpdater={version:()=>running,render:el=>{panel=el;paint()}};
let html=decode(document.getElementById('hdd-embedded-engine').textContent.trim());
if(!safe&&state.current&&!storageError){
  try{html=(await verify(state.current,state.publicKey)).html;running=state.current.version}
  catch(e){bootWarning='Stored release failed verification; embedded V3.2.0 loaded. '+e.message}
}
document.open();document.write(html);document.close();
setTimeout(()=>{
  if(running!==BASE&&!window.HDDProjectBridge?.healthy()){
    const notice=document.createElement('div');notice.style='position:fixed;inset:0;background:white;z-index:99999;padding:2rem;font:16px sans-serif';notice.innerHTML='<h1>Release startup failed</h1><p>Open safe mode to recover.</p><button id="recover32">Open safe mode</button>';document.body.append(notice);notice.querySelector('button').onclick=()=>location.href=location.href.split('?')[0]+'?hdd-safe=1';
  }
},800);
if(location.protocol!=='file:'&&'serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
})();
