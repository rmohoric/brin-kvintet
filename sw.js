// Samo obvestila na telefon. Strani namenoma ne shranjuje, zato se vedno naloži najnovejša.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data.json().data || {}; } catch (_) {}
  e.waitUntil(self.registration.showNotification(d.title || 'Brin Kvintet', {
    body: d.body || '', tag: d.tag || undefined, renotify: !!d.tag, data: { hash: d.hash || 'spili' }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const hash = /^[a-z]+$/.test(e.notification.data.hash) ? e.notification.data.hash : 'spili';
  const url = new URL('./#' + hash, self.registration.scope).href;
  e.waitUntil((async () => {
    const open = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true }))
      .find(c => new URL(c.url).pathname === new URL(url).pathname);
    if (open) { await open.focus(); return open.navigate(url).catch(() => {}); }
    return self.clients.openWindow(url);
  })());
});
