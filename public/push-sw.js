// Shows phone notifications, and opens the app when one is tapped. The app's service worker loads
// this file (vite.config.ts → workbox.importScripts). The text comes from supabase/functions/notify.

const scope = self.registration.scope;
const isDevSite = scope.endsWith('/dev/');

self.addEventListener('push', (event) => {
  let content = {};
  try {
    content = event.data.json();
  } catch {
    // Show something anyway: phones turn notifications off for apps that receive one and stay silent.
  }
  event.waitUntil(
    self.registration.showNotification(content.title || 'Budget', {
      body: content.body || 'Something new was added.',
      tag: content.tag,
      icon: `${scope}icons/${isDevSite ? 'dev' : 'prod'}/icon-192.png`, // iPhones always show the app's own icon
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      // The dev site lives inside production's address, so don't mistake one for the other.
      const open = windows.find((w) => w.url.startsWith(scope) && (isDevSite || !w.url.startsWith(`${scope}dev/`)));
      if (open) await open.focus();
      else await self.clients.openWindow(scope);
    })(),
  );
});
