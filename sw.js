// Xool : fonctionne même sans internet (l'appli et sa bibliothèque restent sur le téléphone)
const C='xool-v3';
const SHELL=['./','index.html','app.js?v=7','config.js?v=2','Bricolage.ttf','Figtree.ttf','manifest.webmanifest','icon-192.png','apple-touch-icon.png'];
const LIB=['https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.93.0/dist/umd/supabase.js','https://unpkg.com/@supabase/supabase-js@2.93.0/dist/umd/supabase.js'];
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(async c=>{
  await Promise.all(SHELL.map(u=>c.add(u).catch(()=>{})));
  for(const u of LIB){try{const r=await fetch(new Request(u,{mode:'no-cors'}));await c.put(u,r);break;}catch(x){}}
}));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))));self.clients.claim();});
const timeout=(p,ms)=>new Promise((ok,ko)=>{const t=setTimeout(()=>ko(new Error('timeout')),ms);p.then(r=>{clearTimeout(t);ok(r);},e=>{clearTimeout(t);ko(e);});});
self.addEventListener('fetch',e=>{const req=e.request;if(req.method!=='GET')return;const u=new URL(req.url);
  // bibliothèque Supabase : d'abord la copie du téléphone (elle ne change jamais pour cette version)
  if(LIB.includes(req.url)){e.respondWith(caches.match(req.url).then(m=>m||fetch(req).then(r=>{const cp=r.clone();caches.open(C).then(c=>c.put(req.url,cp));return r;})));return;}
  if(u.origin!==location.origin)return;
  // l'appli : d'abord internet (pour avoir la dernière version), sinon la copie du téléphone
  e.respondWith(timeout(fetch(req),6000).then(r=>{if(r&&r.ok){const cp=r.clone();caches.open(C).then(c=>c.put(req,cp));}return r;})
    .catch(()=>caches.match(req).then(m=>m||caches.match(req,{ignoreSearch:true})).then(m=>m||(req.mode==='navigate'?caches.match('index.html'):undefined)).then(m=>m||Response.error())));
});
