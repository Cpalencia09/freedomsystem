'use strict';

self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', event => {
  if (event.request.mode !== 'navigate') return;
  // Revalida el HTML al abrir. Los archivos versionados los gestiona la caché HTTP.
  event.respondWith(fetch(event.request, { cache: 'no-cache' }));
});

self.addEventListener('push', event => {
  let data;
  try { data = event.data?.json(); } catch { return; }
  if (!data || !/^\d{4}-\d{2}-\d{2}$/.test(data.day)) return;
  event.waitUntil(Promise.all([
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: './freedom-system-192.png',
      tag: 'class-' + data.tag,
      data: { day: data.day },
    }),
    self.clients.matchAll({ type: 'window' }).then(clients => {
      clients.forEach(client => client.postMessage({ type: 'class-published' }));
    }),
  ]));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const day = event.notification.data?.day;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return;
  const url = new URL('./#operaciones/' + day, self.location.href).href;
  event.waitUntil(self.clients.matchAll({ type: 'window' }).then(async clients => {
    const existing = clients.find(client => client.url.startsWith(self.registration.scope));
    if (existing) { await existing.navigate(url); return existing.focus(); }
    return self.clients.openWindow(url);
  }));
});
