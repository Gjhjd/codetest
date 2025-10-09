// ===========================
// SERVICE WORKER FOR PWA
// ===========================

const CACHE_VERSION = 'gamehub-v1.0.0';
const STATIC_CACHE = `${CACHE_VERSION}-static`;
const DYNAMIC_CACHE = `${CACHE_VERSION}-dynamic`;
const OFFLINE_CACHE = `${CACHE_VERSION}-offline`;

// Files to cache immediately on install
const STATIC_ASSETS = [
    '/',
    '/index.html',
    '/index.css',
    '/online.css',
    '/offline.css',
    '/index.js',
    '/online.js',
    '/offline.js',
    '/pwa-install.js',
    '/manifest.json',
    '/onlinegameadd.json',
    '/offlinegameadd.json'
];

// ===========================
// INSTALL EVENT
// ===========================
self.addEventListener('install', (event) => {
    console.log('[Service Worker] Installing...', CACHE_VERSION);
    
    event.waitUntil(
        caches.open(STATIC_CACHE)
            .then((cache) => {
                console.log('[Service Worker] Caching static assets');
                return cache.addAll(STATIC_ASSETS.map(url => new Request(url, {cache: 'reload'})));
            })
            .catch((error) => {
                console.error('[Service Worker] Cache failed:', error);
            })
    );
    
    // Force the waiting service worker to become the active service worker
    self.skipWaiting();
});

// ===========================
// ACTIVATE EVENT
// ===========================
self.addEventListener('activate', (event) => {
    console.log('[Service Worker] Activating...', CACHE_VERSION);
    
    event.waitUntil(
        caches.keys()
            .then((cacheNames) => {
                return Promise.all(
                    cacheNames.map((cacheName) => {
                        // Delete old caches
                        if (cacheName !== STATIC_CACHE && 
                            cacheName !== DYNAMIC_CACHE && 
                            cacheName !== OFFLINE_CACHE) {
                            console.log('[Service Worker] Deleting old cache:', cacheName);
                            return caches.delete(cacheName);
                        }
                    })
                );
            })
    );
    
    // Take control of all pages immediately
    return self.clients.claim();
});

// ===========================
// FETCH EVENT
// ===========================
self.addEventListener('fetch', (event) => {
    const { request } = event;
    const url = new URL(request.url);
    
    // Skip cross-origin requests
    if (url.origin !== location.origin) {
        // For game icons and external resources, use network first with cache fallback
        event.respondWith(
            fetch(request)
                .then((response) => {
                    // Clone the response
                    const responseClone = response.clone();
                    
                    // Cache successful responses
                    if (response.status === 200) {
                        caches.open(DYNAMIC_CACHE).then((cache) => {
                            cache.put(request, responseClone);
                        });
                    }
                    
                    return response;
                })
                .catch(() => {
                    // If network fails, try to return cached version
                    return caches.match(request);
                })
        );
        return;
    }
    
    // Handle same-origin requests
    event.respondWith(
        caches.match(request)
            .then((cachedResponse) => {
                if (cachedResponse) {
                    // Return cached response and update cache in background
                    fetchAndCache(request);
                    return cachedResponse;
                }
                
                // If not in cache, fetch from network
                return fetchAndCache(request);
            })
            .catch(() => {
                // If both cache and network fail, show offline page
                if (request.destination === 'document') {
                    return caches.match('/index.html');
                }
            })
    );
});

// ===========================
// FETCH AND CACHE HELPER
// ===========================
function fetchAndCache(request) {
    return fetch(request)
        .then((response) => {
            // Check if valid response
            if (!response || response.status !== 200 || response.type === 'error') {
                return response;
            }
            
            // Clone the response
            const responseClone = response.clone();
            
            // Determine cache type
            const url = new URL(request.url);
            let cacheName = DYNAMIC_CACHE;
            
            if (url.pathname.includes('/offline-games/') || 
                url.pathname.includes('/offlineicon/')) {
                cacheName = OFFLINE_CACHE;
            }
            
            // Cache the response
            caches.open(cacheName).then((cache) => {
                cache.put(request, responseClone);
            });
            
            return response;
        });
}

// ===========================
// BACKGROUND SYNC
// ===========================
self.addEventListener('sync', (event) => {
    console.log('[Service Worker] Background sync:', event.tag);
    
    if (event.tag === 'sync-game-data') {
        event.waitUntil(syncGameData());
    }
});

async function syncGameData() {
    try {
        // Sync online games
        const onlineResponse = await fetch('/onlinegameadd.json');
        if (onlineResponse.ok) {
            const cache = await caches.open(STATIC_CACHE);
            await cache.put('/onlinegameadd.json', onlineResponse);
        }
        
        // Sync offline games
        const offlineResponse = await fetch('/offlinegameadd.json');
        if (offlineResponse.ok) {
            const cache = await caches.open(STATIC_CACHE);
            await cache.put('/offlinegameadd.json', offlineResponse);
        }
        
        console.log('[Service Worker] Game data synced successfully');
    } catch (error) {
        console.error('[Service Worker] Sync failed:', error);
    }
}

// ===========================
// PUSH NOTIFICATIONS
// ===========================
self.addEventListener('push', (event) => {
    console.log('[Service Worker] Push notification received');
    
    const options = {
        body: event.data ? event.data.text() : 'New games available!',
        icon: '/icon-192.png',
        badge: '/icon-72.png',
        vibrate: [200, 100, 200],
        tag: 'game-notification',
        actions: [
            {
                action: 'explore',
                title: 'Play Now',
                icon: '/icon-72.png'
            },
            {
                action: 'close',
                title: 'Close',
                icon: '/icon-72.png'
            }
        ]
    };
    
    event.waitUntil(
        self.registration.showNotification('GameHub', options)
    );
});

// ===========================
// NOTIFICATION CLICK
// ===========================
self.addEventListener('notificationclick', (event) => {
    console.log('[Service Worker] Notification clicked:', event.action);
    
    event.notification.close();
    
    if (event.action === 'explore') {
        event.waitUntil(
            clients.openWindow('/')
        );
    }
});

// ===========================
// MESSAGE HANDLER
// ===========================
self.addEventListener('message', (event) => {
    console.log('[Service Worker] Message received:', event.data);
    
    if (event.data.type === 'SKIP_WAITING') {
        self.skipWaiting();
    }
    
    if (event.data.type === 'CACHE_URLS') {
        const urls = event.data.urls;
        event.waitUntil(
            caches.open(OFFLINE_CACHE).then((cache) => {
                return cache.addAll(urls);
            })
        );
    }
    
    if (event.data.type === 'CLEAR_CACHE') {
        event.waitUntil(
            caches.keys().then((cacheNames) => {
                return Promise.all(
                    cacheNames.map((cacheName) => {
                        return caches.delete(cacheName);
                    })
                );
            })
        );
    }
});

// ===========================
// PERIODIC BACKGROUND SYNC
// ===========================
self.addEventListener('periodicsync', (event) => {
    console.log('[Service Worker] Periodic sync:', event.tag);
    
    if (event.tag === 'update-games') {
        event.waitUntil(syncGameData());
    }
});

// ===========================
// CACHE CLEANUP
// ===========================
async function cleanupOldCaches() {
    const cacheNames = await caches.keys();
    const now = Date.now();
    const MAX_CACHE_AGE = 7 * 24 * 60 * 60 * 1000; // 7 days
    
    for (const cacheName of cacheNames) {
        const cache = await caches.open(cacheName);
        const requests = await cache.keys();
        
        for (const request of requests) {
            const response = await cache.match(request);
            const dateHeader = response.headers.get('date');
            
            if (dateHeader) {
                const cacheDate = new Date(dateHeader).getTime();
                if (now - cacheDate > MAX_CACHE_AGE) {
                    await cache.delete(request);
                    console.log('[Service Worker] Deleted old cache entry:', request.url);
                }
            }
        }
    }
}

// Run cleanup periodically
setInterval(cleanupOldCaches, 24 * 60 * 60 * 1000); // Once per day
