const CACHE_NAME = 'litearcade-v1';
const CORE_ASSETS = [
  '/',
  '/index.html',
  '/online.html',
  '/offline.html',
  '/index.css',
  '/online.css',
  '/offline.css',
  '/index.js',
  '/online.js',
  '/offline.js',
  '/pwa-install.js',
  '/manifest.json',
  '/onlinegameadd.json',
  '/offlinegameadd.json',
  '/offlineicon/app-icon-192.svg',
  '/offlineicon/app-icon-512.svg',
  '/offlineicon/app-og.svg',
  '/offlineicon/snake.svg',
  '/offlineicon/mines.svg',
  '/offline-games/snake/index.html',
  '/offline-games/minesweeper/index.html'
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await Promise.allSettled(CORE_ASSETS.map((u) => cache.add(u)));
  })());
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.map((k) => k === CACHE_NAME ? null : caches.delete(k))))
  );
  self.clients.claim();
});

async function cacheFirst(event) {
  const cached = await caches.match(event.request);
  if (cached) return cached;
  try {
    const res = await fetch(event.request);
    const cache = await caches.open(CACHE_NAME);
    cache.put(event.request, res.clone());
    return res;
  } catch (e) {
    return cached || Response.error();
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (url.origin === location.origin) {
    event.respondWith(cacheFirst(event));
    return;
  }
  // For cross-origin images/icons, use cache-first as well
  if (request.destination === 'image') {
    event.respondWith(cacheFirst(event));
    return;
  }
  // Network first for external pages if needed
  event.respondWith(
    (async () => {
      try {
        const res = await fetch(request);
        const cache = await caches.open(CACHE_NAME);
        cache.put(request, res.clone());
        return res;
      } catch (e) {
        const cached = await caches.match(request);
        return cached || Response.error();
      }
    })()
  );
});

