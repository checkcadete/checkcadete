/* public/sw.js — CheckCadete (notificações) */

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { title: "CheckCadete", body: event.data ? event.data.text() : "" };
  }

  const title = payload.title || "CheckCadete";
  const options = {
    body: payload.body || "",
    icon: "/favicon/android-chrome-192x192.png",
    badge: "/icons/badge-72.png", // Monocromático (barra de estado no Android)
    tag: payload.tag || undefined,
    renotify: Boolean(payload.tag), // Mesmo com a mesma tag, voltar a avisar
    data: { url: payload.url || "/", notificationId: payload.notificationId || null },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const { url, notificationId } = event.notification.data || {};
  const target = new URL(url || "/", self.location.origin);
  if (notificationId) target.searchParams.set("notification", notificationId); // A página marca como lida

  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const existing = windows.find(
        (client) => new URL(client.url).origin === self.location.origin,
      );

      if (existing) {
        await existing.focus();
        return existing.navigate(target.href);
      }
      return self.clients.openWindow(target.href);
    })(),
  );
});
