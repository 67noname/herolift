// The offline document and its heading font are cached. Auth and workout traffic bypass the worker.
const cacheName = 'herolift-offline-v4';
self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(['/offline.html', '/fonts/geist-latin.woff2'])).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith('herolift-offline-') && name !== cacheName) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const fontUrl = new URL('/fonts/geist-latin.woff2', self.location.origin).href;
  if (event.request.method === 'GET' && event.request.url === fontUrl) {
    event.respondWith(caches.open(cacheName).then(async cache => (await cache.match(fontUrl)) || fetch(event.request)));
    return;
  }
  if (event.request.mode !== 'navigate' || new URL(event.request.url).origin !== self.location.origin) return;
  event.respondWith(fetch(event.request).catch(() => caches.match('/offline.html')));
});
