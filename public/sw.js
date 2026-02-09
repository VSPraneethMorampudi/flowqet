// Service Worker for Flowqet PWA
const CACHE_NAME = 'flowqet-v2';
const API_CACHE_NAME = 'flowqet-api-v2';
const urlsToCache = [
  '/',
  '/index.html',
  '/manifest.json',
  '/favicon.ico'
];

// Install event - cache resources
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        console.log('Opened cache');
        return cache.addAll(urlsToCache);
      })
      .catch((err) => {
        console.error('Cache addAll failed:', err);
      })
  );
  self.skipWaiting();
});

// Activate event - clean up old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME && cacheName !== API_CACHE_NAME) {
            console.log('Deleting old cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  return self.clients.claim();
});

// Helper function to check if request is to our API
function isApiRequest(url) {
  try {
    const urlObj = new URL(url);
    return urlObj.pathname.startsWith('/api/') || 
           urlObj.hostname.includes('flowqet.crafttori.com') ||
           urlObj.hostname.includes('api');
  } catch {
    return false;
  }
}

// Helper function to check if request method is cacheable
function isCacheableMethod(method) {
  return method === 'GET';
}

// Fetch event - serve from cache, fallback to network
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip non-GET requests for API
  if (isApiRequest(request.url) && !isCacheableMethod(request.method)) {
    // For POST/PUT/DELETE, try network first, don't cache
    event.respondWith(
      fetch(request).catch(() => {
        // If offline, return a response indicating the action was queued
        return new Response(
          JSON.stringify({ 
            success: false, 
            error: 'Offline - action queued for sync',
            queued: true 
          }),
          {
            status: 503,
            headers: { 'Content-Type': 'application/json' }
          }
        );
      })
    );
    return;
  }

  // For GET requests and static assets
  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      // Return cached version if available
      if (cachedResponse) {
        // For API requests, also try to fetch fresh data in background
        if (isApiRequest(request.url)) {
          fetch(request)
            .then((networkResponse) => {
              if (networkResponse.ok) {
                const cache = caches.open(API_CACHE_NAME);
                cache.then((c) => c.put(request, networkResponse.clone()));
              }
            })
            .catch(() => {
              // Network failed, cached response is fine
            });
        }
        return cachedResponse;
      }

      // Not in cache, fetch from network
      return fetch(request)
      .then((response) => {
          // Don't cache non-successful responses
          if (!response.ok) {
            return response;
          }

          // Clone the response
          const responseToCache = response.clone();

          // Cache API responses
          if (isApiRequest(request.url)) {
            caches.open(API_CACHE_NAME).then((cache) => {
              cache.put(request, responseToCache);
            });
          } else {
            // Cache static assets
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(request, responseToCache);
            });
          }

          return response;
        })
        .catch(() => {
          // Network failed and not in cache
          // For API requests, return a meaningful offline response
          if (isApiRequest(request.url)) {
            return new Response(
              JSON.stringify({ 
                error: 'Offline - no cached data available',
                offline: true 
              }),
              {
                status: 503,
                headers: { 'Content-Type': 'application/json' }
              }
            );
          }

          // For static assets, return a basic offline page if it's a navigation request
          if (request.mode === 'navigate') {
            return caches.match('/index.html');
          }

          return new Response('Offline', { status: 503 });
        });
      })
  );
});

// Push notification event
self.addEventListener('push', (event) => {
  const options = {
    body: event.data ? event.data.text() : 'New notification from Flowqet',
    icon: '/favicon.ico',
    badge: '/favicon.ico',
    vibrate: [200, 100, 200],
    tag: 'flowqet-notification',
    requireInteraction: false,
    actions: [
      {
        action: 'open',
        title: 'Open App'
      },
      {
        action: 'close',
        title: 'Close'
      }
    ]
  };

  event.waitUntil(
    self.registration.showNotification('Flowqet', options)
  );
});

// Notification click event
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  if (event.action === 'open' || !event.action) {
    event.waitUntil(
      clients.openWindow('/')
    );
  }
});

// Background sync for offline actions
self.addEventListener('sync', (event) => {
  if (event.tag === 'background-sync' || event.tag.startsWith('sync-')) {
    event.waitUntil(
      // Notify clients to sync
      self.clients.matchAll().then((clients) => {
        clients.forEach((client) => {
          client.postMessage({
            type: 'SYNC_REQUEST',
            tag: event.tag
          });
        });
      })
    );
  }
});

// Message handler for communication with clients
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  
  if (event.data && event.data.type === 'CACHE_URLS') {
    event.waitUntil(
      caches.open(CACHE_NAME).then((cache) => {
        return cache.addAll(event.data.urls);
      })
    );
  }
});

