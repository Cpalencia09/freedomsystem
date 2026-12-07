'use strict';

self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', event => {
  if (event.request.mode !== 'navigate') return;
  // Revalida el HTML al abrir. Los archivos versionados los gestiona la caché HTTP.
  event.respondWith(fetch(event.request, { cache: 'no-cache' }));
});
