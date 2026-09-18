const CACHE = 'soulink-shell-v2';
const PREFIX = 'soulink-shell-';
const LOCAL = ['localhost', '127.0.0.1', '[::1]'].includes(self.location.hostname);

function asset(url) {
  return url.origin === self.location.origin &&
    !/^\/(api|app|@|node_modules|__)/.test(url.pathname) &&
    /\.(js|css|woff2?|png|jpg|jpeg|svg|webp|ico)$/.test(url.pathname);
}
function validAsset(url, response) {
  if (!response.ok || response.redirected) return false;
  const type = response.headers.get('content-type') || '';
  if (url.pathname.endsWith('.css')) return type.includes('text/css');
  if (url.pathname.endsWith('.js')) return /javascript/.test(type);
  return !type.includes('text/html');
}
self.addEventListener('install', event => {
  event.waitUntil((LOCAL ? Promise.resolve() : caches.open(CACHE).then(cache => cache.addAll(['/', '/manifest.json'])))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith(PREFIX) && (LOCAL || key !== CACHE))
    .map(key => caches.delete(key))))
    .then(() => LOCAL ? self.registration.unregister() : self.clients.claim()));
});
self.addEventListener('message', event => {
  if (LOCAL || event.data?.type !== 'CACHE_RESOURCES' || !Array.isArray(event.data.urls)) return;
  const urls = event.data.urls.filter(value => { try { return asset(new URL(value)); } catch { return false; } }).slice(0, 100);
  event.waitUntil(caches.open(CACHE).then(cache => Promise.allSettled(urls.map(async value => {
    const url = new URL(value);
    const request = new Request(url, { headers: { Accept: url.pathname.endsWith('.css') ? 'text/css,*/*;q=0.1' : '*/*' } });
    const response = await fetch(request);
    if (validAsset(url, response)) await cache.put(request, response);
  }))));
});
self.addEventListener('fetch', event => {
  const req = event.request, url = new URL(req.url);
  if (LOCAL || req.method !== 'GET' || url.origin !== self.location.origin ||
    url.pathname.startsWith('/api/') || url.pathname.includes('__') ||
    url.searchParams.has('_rsc') || req.headers.has('rsc')) return;
  if (req.mode === 'navigate' && url.pathname === '/') {
    event.respondWith(fetch(req).then(response => {
      if (response.ok && !response.redirected && response.headers.get('content-type')?.includes('text/html')) {
        const copy = response.clone();
        event.waitUntil(caches.open(CACHE).then(cache => cache.put('/', copy)));
      }
      return response;
    }).catch(() => caches.open(CACHE).then(cache => cache.match('/'))
      .then(response => response || new Response('Abre Soulink una vez con conexión.', { status: 503 }))));
    return;
  }
  if (!asset(url)) return;
  event.respondWith(caches.open(CACHE).then(async cache => {
    const cached = await cache.match(req);
    if (cached && validAsset(url, cached)) return cached;
    const response = await fetch(req);
    if (validAsset(url, response)) {
      const copy = response.clone();
      event.waitUntil(cache.put(req, copy));
    }
    return response;
  }));
});
