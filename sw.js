// Service worker: lets the app install as a phone app and open without a connection.
// The page itself is fetched fresh when online (so updates show up right away) and
// falls back to the cached copy offline. Data always comes live from Supabase.
const CACHE='mealprep-v1';
const SHELL=['./','./index.html','./manifest.webmanifest','./icon-180.png','./icon-192.png','./icon-512.png','./icon-maskable-512.png','./vendor/supabase-2.49.4.js','./vendor/591.supabase.js'];

self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});

self.addEventListener('fetch',e=>{const req=e.request;if(req.method!=='GET')return;const url=new URL(req.url);
 // Fonts: cache after first use
 if(url.host==='fonts.googleapis.com'||url.host==='fonts.gstatic.com'){e.respondWith(caches.open(CACHE).then(async c=>{const hit=await c.match(req);if(hit)return hit;const res=await fetch(req);if(res.ok||res.type==='opaque')c.put(req,res.clone());return res}));return}
 if(url.origin!==location.origin)return; // Supabase and everything else: straight to the network
 if(req.mode==='navigate'||url.pathname.endsWith('/index.html')){
  e.respondWith(fetch(req).then(res=>{if(res.ok){const copy=res.clone();caches.open(CACHE).then(c=>c.put('./index.html',copy))}return res}).catch(()=>caches.match('./index.html')));return}
 e.respondWith(caches.match(req).then(hit=>hit||fetch(req).then(res=>{if(res.ok){const copy=res.clone();caches.open(CACHE).then(c=>c.put(req,copy))}return res})))});
