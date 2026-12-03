/// <reference lib="webworker" />
/**
 * Service worker custom (injectManifest).
 *
 * Oltre al precaching degli asset gestisce gli eventi push: mostra la
 * notifica e, al clic, apre/focalizza l'app sull'URL indicato.
 *
 * Nota: questo file e' escluso da vue-tsc (richiede i tipi del Web Worker,
 * incompatibili con quelli del DOM usati dal resto dell'app).
 */
import { cleanupOutdatedCaches, precacheAndRoute } from 'workbox-precaching';
import { registerRoute } from 'workbox-routing';
import { NetworkFirst } from 'workbox-strategies';

declare const self: ServiceWorkerGlobalScope;

interface PushData {
  title?: string;
  body?: string;
  url?: string;
  tag?: string;
}

cleanupOutdatedCaches();
// Il manifest viene iniettato in build da vite-plugin-pwa.
precacheAndRoute(self.__WB_MANIFEST);

// Navigazione: prova la rete e, se offline, serve la shell dalla cache.
registerRoute(
  ({ request }) => request.mode === 'navigate',
  new NetworkFirst({ cacheName: 'navigation' }),
);

self.addEventListener('push', (event) => {
  let data: PushData = {};
  try {
    data = event.data ? (event.data.json() as PushData) : {};
  } catch {
    data = { body: event.data?.text() };
  }

  event.waitUntil(
    self.registration.showNotification(data.title ?? 'Glicemate', {
      body: data.body ?? '',
      icon: '/icons/icon.svg',
      badge: '/icons/icon.svg',
      tag: data.tag,
      data: { url: data.url ?? '/' },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target =
    (event.notification.data as { url?: string } | null)?.url ?? '/';
  const absolute = new URL(target, self.location.origin).href;

  event.waitUntil(
    (async () => {
      const clientList = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });
      for (const client of clientList) {
        if (client.url.startsWith(self.location.origin) && 'focus' in client) {
          await client.navigate(absolute);
          return client.focus();
        }
      }
      return self.clients.openWindow(absolute);
    })(),
  );
});
