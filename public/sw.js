self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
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
