const CACHE = 'hydrotracker-v6-network-first';
const ROOT = new URL('./', self.location.href);
const CORE = new URL('index.html', ROOT).href;
const OPTIONAL = ['manifest-v6.webmanifest', 'icon-v6-192.png', 'icon-v6-512.png', 'apple-touch-icon-v6.png', 'ui-drop-v6.png', 'ui-gear-v6.png'];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const response = await fetch(CORE, {cache: 'reload'});
    if (!response.ok) throw new Error('Cannot load app');
    await cache.put(CORE, response);
    await Promise.allSettled(OPTIONAL.map(async path => {
      const url = new URL(path, ROOT).href;
      const res = await fetch(url, {cache: 'reload'});
      if (res.ok) await cache.put(url, res);
    }));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key !== CACHE && key.startsWith('hydrotracker')) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== ROOT.origin || !url.pathname.startsWith(ROOT.pathname)) return;
  const navigation = request.mode === 'navigate';
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const response = await fetch(request, {cache: 'no-store'});
      if (response.ok) {
        if (navigation || OPTIONAL.some(p => url.pathname === new URL(p, ROOT).pathname)) {
          try { await cache.put(navigation ? CORE : request, response.clone()); } catch (_) {}
        }
        return response;
      }
      if (response.status < 500) return response;
      throw new Error('Server unavailable');
    } catch (_) {
      return (await cache.match(navigation ? CORE : request)) || new Response('Brak połączenia z internetem.', {status: 503, headers: {'Content-Type': 'text/plain; charset=utf-8'}});
    }
  })());
});
