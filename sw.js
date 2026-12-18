// Service worker gerado/versionado pelo build (scripts/build.ts).
const VERSION = 'dea68b25e9d7';
const PRECACHE = [
  "./",
  "./index.html",
  "./manifest.webmanifest?v=dea68b25e9d7",
  "./css/style.css?v=dea68b25e9d7",
  "./favicon.svg?v=dea68b25e9d7",
  "./icons/icon-192.png?v=dea68b25e9d7",
  "./icons/icon-512.png?v=dea68b25e9d7",
  "./icons/icon-maskable-512.png?v=dea68b25e9d7",
  "./icons/apple-touch-icon.png?v=dea68b25e9d7",
  "./js/storage.js?v=dea68b25e9d7",
  "./js/compatibility.js?v=dea68b25e9d7",
  "./js/modal.js?v=dea68b25e9d7",
  "./js/app.js?v=dea68b25e9d7",
  "./js/pwa.js?v=dea68b25e9d7",
  "./data/challenges.generated.js?v=dea68b25e9d7"
];
const CACHE_NAME = `desafios-perguntas-${VERSION}`;

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
          }
          return response;
        })
        .catch(async () => {
          const cache = await caches.open(CACHE_NAME);
          return (await cache.match(request)) ||
            (await cache.match('./')) ||
            (await cache.match('./index.html'));
        })
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(cached => {
      if (cached) return cached;
      return fetch(request)
        .then(response => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => caches.match(request, { ignoreSearch: true }));
    })
  );
});
