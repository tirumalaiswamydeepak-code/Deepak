// Stable bootstrap cache. Signed engine updates are explicitly downloaded by the update centre.
const CACHE='deepak-hdd-v32-bootstrap-1';
const ASSETS=['./index.html','./manifest.json','./icon-192.png','./icon-512.png','./apple-touch-icon.png'];
const scope=new URL(self.registration.scope);
const shell=new URL('./index.html',scope).href;
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==scope.origin)return;
  const u=new URL(e.request.url);
  if(e.request.mode==='navigate'&&(u.pathname===scope.pathname||u.pathname===new URL(shell).pathname)){
    e.respondWith(caches.open(CACHE).then(async c=>(await c.match(shell))||fetch(e.request)));return;
  }
  if(ASSETS.slice(1).some(a=>u.href===new URL(a,scope).href))e.respondWith(caches.open(CACHE).then(async c=>(await c.match(e.request))||fetch(e.request)));
});
