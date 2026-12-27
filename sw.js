const prefix = 'week-checkpoint:';
const version = prefix + '3';
const assets = ['index.html', 'app.css', 'app.js', 'app.webmanifest',
  'icon-180.png', 'icon-192.png', 'icon-512.png'];
const urls = assets.map(name => new URL(name, self.registration.scope).href);

self.addEventListener('install', event => {
  event.waitUntil(caches.open(version).then(cache => cache.addAll(
    urls.map(url => new Request(url, { cache: 'reload' }))
  )));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== version) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const target = new URL(request.url);
  target.search = '';
  const url = target.href === self.registration.scope ? urls[0] : target.href;
  if (!urls.includes(url)) return;
  event.respondWith(caches.open(version).then(async cache =>
    (await cache.match(url)) || fetch(request)
  ));
});
