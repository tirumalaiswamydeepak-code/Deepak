// Node integration harness: uses a minimal DOM facade, real WebCrypto and storage.
const vm=require('vm'),fs=require('fs'),assert=require('assert'),{webcrypto,createHash,createPublicKey}=require('crypto');
const root=__dirname;
const file=(x)=>fs.readFileSync(x,'utf8');
const args=process.argv.slice(2);
if(args.length!==3)throw Error('Usage: node test.cjs <backup.json> <public.pem> <signed-release.json>');
const original=JSON.parse(file(args[0])), pem=file(args[1]),pkg=JSON.parse(file(args[2]));
const fingerprint=createHash('sha256').update(createPublicKey(pem).export({type:'spki',format:'der'})).digest('hex');
const stateKey='deepakHDD_update_state_v1', projectKey='deepakHDD_v31_recovery';
let checks=0;function ok(v,label){assert(v,label);console.log('PASS',label);checks++}
function environment(map,safe=false,fetchPayload=null){
 const elements=new Map();let navTarget=null,docHTML='',ctx;
 class El{
  constructor(){this.style={};this.classList={remove(){},toggle(){}};this.isConnected=true;this.value='';this.textContent='';this._html='';this.children=new Map()}
  set innerHTML(v){this._html=v;this.children.clear()}
  get innerHTML(){return this._html}
  querySelector(s){if(s.startsWith('[data-a="')&&!this._html.includes(s.slice(1,-1)))return null;if(!this.children.has(s))this.children.set(s,new El());return this.children.get(s)}
  querySelectorAll(){return []}
  prepend(){} appendChild(){} append(){} setAttribute(){} click(){}
 }
 const get=id=>{if(!elements.has(id))elements.set(id,new El());return elements.get(id)};
 const storage={getItem:k=>map.has(k)?map.get(k):null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k)};
 const document={getElementById:get,querySelector(s){if(s==='#projectSelect option')return get('projectSelect').innerHTML.includes('<option')?new El():null;return null},querySelectorAll:()=>[],createElement:()=>new El(),body:new El(),open(){},write(html){docHTML=html;for(const m of html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi))vm.runInContext(m[1],ctx)},close(){},addEventListener(){}};
 const loc={_href:'file:///test/index.html'+(safe?'?hdd-safe=1':''),get href(){return this._href},set href(v){navTarget=v;this._href=v},protocol:'file:'};
 const win={console,document,localStorage:storage,crypto:webcrypto,TextEncoder,TextDecoder,URL,Blob,Uint8Array,atob,btoa,location:loc,navigator:{},setTimeout,clearTimeout,confirm:()=>true,prompt:()=>fingerprint.slice(-12),addEventListener(){},scrollTo(){},AbortController,fetch:async()=>new Response(JSON.stringify(fetchPayload??pkg))};
 win.window=win;ctx=vm.createContext(win);
 return {get,ctx,doc:document,run:s=>vm.runInContext(s,ctx),map,nav:()=>navTarget,loadBaseline(html){document.write(html)}, async boot(){get('hdd-embedded-engine').textContent=Buffer.from(file(root+'/dist/engine.html')).toString('base64');await vm.runInContext(file(root+'/loader.js'),ctx)},panel(){const el=new El();win.HDDUpdater.render(el);return el}};
}
const wait=()=>new Promise(r=>setTimeout(r,120));
async function input(panel,selector,text){panel.querySelector(selector).onchange({target:{files:[{size:Buffer.byteLength(text),text:async()=>text}]}});await wait()}
async function click(panel,name){await panel.querySelector('[data-a="'+name+'"]').onclick();await wait()}
(async()=>{
 const seed=new Map([[projectKey,JSON.stringify(original.projects)],[projectKey+'_active',original.projects[0].id],['deepak_catalogue_v2','[]']]);
 const old=environment(new Map(seed));old.loadBaseline(file(root+'/baseline-r2.html'));
 const env=environment(new Map(seed));await env.boot();
 ok(env.run('HDDUpdater.version()')==='3.2.0','Embedded V3.2.0 starts');
 ok(env.run('projects.length')===original.projects.length,'Actual uploaded backup project count preserved');
 ok(env.run('JSON.stringify(projects)')===old.run('JSON.stringify(projects)'),'R2 and V3.2 project data match byte for byte after normal initialization');
 ok(env.run('JSON.stringify(projects.map(p=>calc(p)))')===old.run('JSON.stringify(projects.map(p=>calc(p)))'),'R2 and V3.2 engineering calculation snapshots match for uploaded projects');
 let samplePrior=old.run('JSON.stringify([0,1,2].map(i=>calc(sample(i))))'),sampleCurrent=env.run('JSON.stringify([0,1,2].map(i=>calc(sample(i))))');
 ok(samplePrior===sampleCurrent,'Three built-in samples produce identical calculation snapshots');
 const originalNav=JSON.parse(old.run('JSON.stringify(nav)'));const newNav=JSON.parse(env.run('JSON.stringify(nav)'));ok(JSON.stringify(newNav.slice(0,-1))===JSON.stringify(originalNav),'All original navigation entries preserved');
 const panel=env.panel();await input(panel,'#hdd-key-file',pem);
 ok(JSON.parse(env.map.get(stateKey)).fingerprint===fingerprint,'Publisher key enrolled and fingerprint matches');
 const corrupt={...pkg,signature:pkg.signature.slice(0,-10)+'AAAAAAAAAA'};await input(panel,'#hdd-package',JSON.stringify(corrupt));
 ok(!panel.innerHTML.includes('Verified candidate')&&!JSON.parse(env.map.get(stateKey)).current,'Invalid signature rejected');
 const tamper={...pkg,payload:pkg.payload.slice(0,-8)+'AAAAAAAA'};await input(panel,'#hdd-package',JSON.stringify(tamper));
 ok(!panel.innerHTML.includes('Verified candidate')&&!JSON.parse(env.map.get(stateKey)).current,'Modified payload rejected');
 await input(panel,'#hdd-package',JSON.stringify(pkg));ok(panel.innerHTML.includes('Verified candidate V'+pkg.version),'Valid signed offline package verified');
 await click(panel,'install');
 const installed=JSON.parse(env.map.get(stateKey));ok(installed.current.version===pkg.version&&installed.canRollback,'Verified install commits engine and previous version');
 ok(installed.backup.projects.length===original.projects.length,'Automatic pre-update snapshot retained');
 const next=environment(env.map);await next.boot();
 ok(next.run('HDDUpdater.version()')===pkg.version,'Stored release verified and executed after restart');
 ok(next.run('JSON.stringify(projects)')===env.run('JSON.stringify(projects)'),'Projects unchanged after update');
 const nextPanel=next.panel();await input(nextPanel,'#hdd-package',JSON.stringify(pkg));
 ok(!nextPanel.innerHTML.includes('Verified candidate'),'Same-version update blocked');
 const recovery=environment(env.map,true);await recovery.boot();ok(recovery.run('HDDUpdater.version()')==='3.2.0','Safe mode bypasses installed update');
 await click(nextPanel,'rollback');
 const rolled=environment(env.map);await rolled.boot();ok(rolled.run('HDDUpdater.version()')==='3.2.0','Rollback returns to embedded version');
 ok(rolled.run('JSON.stringify(projects)')===env.run('JSON.stringify(projects)'),'Rollback preserves current projects');
 let feed=rolled.panel();feed.querySelector('#hdd-feed').value='http://insecure.invalid/latest';feed.querySelector('#hdd-feed').oninput();await click(feed,'saveurl');ok(!JSON.parse(env.map.get(stateKey)).url,'Non-HTTPS feed rejected');
 feed.querySelector('#hdd-feed').value='https://example.invalid/latest.hddrelease.json';feed.querySelector('#hdd-feed').oninput();await click(feed,'saveurl');ok(JSON.parse(env.map.get(stateKey)).url.startsWith('https://'),'HTTPS feed accepted');
 await click(feed,'check');ok(feed.innerHTML.includes('Verified candidate V'+pkg.version),'Simulated HTTPS release retrieval uses same verification path');
 // Import original backup with the original importer. The number should increase exactly.
 const before=rolled.run('projects.length');
 rolled.ctx.testBackup=JSON.stringify(original);rolled.run('restore({target:{files:[{text:async()=>testBackup}],value:""}})');await wait();
 ok(rolled.run('projects.length')===before+original.projects.length,'Original JSON import adds every project');
 // Simulate tampering with a stored update, ensure fallback.
 const altered=JSON.parse(env.map.get(stateKey));altered.current={...pkg,payload:tamper.payload};env.map.set(stateKey,JSON.stringify(altered));const bad=environment(env.map);await bad.boot();ok(bad.run('HDDUpdater.version()')==='3.2.0','Stored tampered update falls back to embedded baseline');
 console.log('TOTAL',checks,'checks passed. DOM and network mocked; cryptography and calculations real.');
})().catch(e=>{console.error(e);process.exitCode=1});
