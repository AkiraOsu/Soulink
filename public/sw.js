const CACHE='soulink-shell-v1';
self.addEventListener('install',event=>{event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(['/','/manifest.json'])).then(()=>self.skipWaiting()));});
self.addEventListener('activate',event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('soulink-shell-')&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));});
self.addEventListener('message',event=>{if(event.data?.type==='CACHE_RESOURCES'&&Array.isArray(event.data.urls)){const urls=event.data.urls.filter(value=>{try{const u=new URL(value);return u.origin===self.location.origin&&/\.(js|css|woff2?)(\?|$)/.test(u.pathname+u.search)}catch{return false}}).slice(0,100);event.waitUntil(caches.open(CACHE).then(cache=>Promise.allSettled(urls.map(url=>cache.add(url)))));}});
self.addEventListener('fetch',event=>{
 const req=event.request,url=new URL(req.url);
 if(req.method!=='GET'||url.origin!==self.location.origin||url.pathname.startsWith('/api/')||url.pathname.includes('__')||url.searchParams.has('_rsc')||req.headers.has('rsc'))return;
 if(req.mode==='navigate'){event.respondWith(fetch(req).then(res=>{if(res.ok&&res.headers.get('content-type')?.includes('text/html')){const copy=res.clone();event.waitUntil(caches.open(CACHE).then(cache=>cache.put('/',copy)));}return res;}).catch(()=>caches.match('/').then(res=>res||new Response('Abre Soulink una vez con conexión.',{status:503}))));return;}
 if(['script','style','font','image'].includes(req.destination)){event.respondWith(caches.match(req).then(cached=>cached||fetch(req).then(res=>{if(res.ok){const copy=res.clone();event.waitUntil(caches.open(CACHE).then(cache=>cache.put(req,copy)));}return res;})));}
});
