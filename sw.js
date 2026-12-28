const CACHE="cabide-v13";
const ARQ=["./","index.html","estilo.css","exemplos.js","app.js","manifest.webmanifest","icon-180.png","icon-192.png","icon-512.png",
"fontes/big-shoulders-display-latin-800-normal.woff2","fontes/ibm-plex-mono-latin-400-normal.woff2","fontes/ibm-plex-mono-latin-500-normal.woff2","fontes/ibm-plex-mono-latin-600-normal.woff2"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ARQ)).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n!==CACHE).map(n=>caches.delete(n)))).then(()=>self.clients.claim()))});
/* rede primeiro, para as atualizações chegarem; sem internet, usa a cópia guardada */
self.addEventListener("fetch",e=>{const r=e.request;if(r.method!=="GET"||new URL(r.url).origin!==location.origin)return;
e.respondWith(fetch(r,{cache:"no-cache"}).then(res=>{if(res.ok){const c=res.clone();caches.open(CACHE).then(x=>x.put(r,c))}return res}).catch(()=>caches.match(r,{ignoreSearch:true})))});
