const CACHE_NAME = 'rda-l1-portal-v1';
const PRECACHE_ASSETS = [
  '/',
  '/manifest.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_ASSETS))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .catch(() => {})
      .then(() => self.clients.claim())
  );
});

// Network-first for same-origin static assets (never caches /api/* so live data & auth stay fresh)
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (!req || req.method !== 'GET') return;
  let url;
  try {
    url = new URL(req.url);
  } catch {
    return;
  }
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;

  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok && res.type === 'basic') {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req))
  );
});

self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = {
      title: 'RDA L1 Portal',
      body: event.data ? event.data.text() : 'You have a new update.'
    };
  }

  const title = payload.title || 'RDA L1 Portal';
  const options = {
    body: payload.body || '',
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    tag: payload.tag || 'rda-portal-push',
    renotify: true,
    requireInteraction: Boolean(payload.requireInteraction),
    data: {
      partnerId: payload.partnerId || '',
      kind: payload.kind || 'message',
      callId: payload.callId || '',
      url: payload.url || '/#messages'
    }
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const data = (event.notification && event.notification.data) || {};
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientsList) => {
      for (const client of clientsList) {
        if ('focus' in client) {
          client.focus();
          client.postMessage({
            type: data.kind === 'account_approved' ? 'ACCOUNT_APPROVED' : 'FOCUS_CHAT',
            partnerId: data.partnerId || '',
            kind: data.kind || 'message',
            url: data.url || '/'
          });
          return;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(data.url || '/#messages');
      }
      return undefined;
    })
  );
});
