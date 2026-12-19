// ALEFIT service worker: shows the "rest is over" push sent by the push server.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {}
  const scope = self.registration.scope;
  event.waitUntil(
    self.registration.showNotification(data.title || 'Recupero finito', {
      body: data.body || 'Torna ad allenarti',
      tag: data.tag || 'rest',
      renotify: true,
      icon: scope + 'icon-192.png',
      badge: scope + 'icon-192.png',
      vibrate: [200, 100, 200],
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = self.registration.scope + 'workout';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) if ('focus' in c) return c.focus();
      return self.clients.openWindow(url);
    }),
  );
});
