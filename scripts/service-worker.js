const prefix = `AquaSave:${self.registration.scope}:`;
const cacheName = `${prefix}__AQUASAVE_BUILD__`;
const files = ['index.html', 'manifest.webmanifest', 'app-icon-192.png', 'app-icon-512.png', 'apple-touch-icon.png', /* asset list */];
const urls = files.map(file => new URL(file, self.registration.scope).href);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll(urls.map(url => new Request(url, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const obsolete = (await caches.keys()).filter(key => key.startsWith(prefix) && key !== cacheName);
    await Promise.all(obsolete.map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  url.search = '';
  url.hash = '';
  const address = url.href === self.registration.scope ? urls[0] : url.href;
  if (!urls.includes(address)) return;
  event.respondWith((async () => {
    const cached = await (await caches.open(cacheName)).match(address);
    return cached ?? fetch(event.request);
  })());
});
