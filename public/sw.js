const CACHE_NAME = 'zeroredact-v2';
const ASSETS_TO_CACHE = [
  '/',
  '/favicon.svg',
  '/manifest.json'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS_TO_CACHE))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) =>
      Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            return caches.delete(cacheName);
          }
        })
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;

  if (request.method !== 'GET' || !request.url.startsWith('http')) {
    return;
  }

  // Never cache the editor shell, PDF worker, or Vite/module assets with cache-first.
  // Stale /app HTML was a common cause of "draw/export broken" after deploys.
  const url = new URL(request.url);
  const isNavigation = request.mode === 'navigate' || url.pathname === '/app' || url.pathname.endsWith('/app');
  const isWorker = url.pathname.includes('pdf.worker');
  const isModule = url.pathname.includes('/_astro/') || url.pathname.includes('/src/') || url.pathname.includes('@');

  if (isNavigation || isWorker || isModule) {
    event.respondWith(
      fetch(request)
        .then((networkResponse) => networkResponse)
        .catch(() => caches.match(request))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse;
      }
      return fetch(request).then((networkResponse) => {
        if (networkResponse.ok && !request.url.includes('chrome-extension')) {
          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(request, responseToCache);
          });
        }
        return networkResponse;
      }).catch(() => undefined);
    })
  );
});
