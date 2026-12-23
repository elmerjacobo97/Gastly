// Push only: no fetch handler or cache, so balances are never served stale.

self.addEventListener("push", (event) => {
  // Browsers with Declarative Web Push may send no data and show it themselves.
  if (!event.data) return;

  const { notification } = event.data.json();
  event.waitUntil(
    self.registration.showNotification(notification.title, {
      body: notification.body,
      tag: notification.tag,
      icon: "/icon-192.png",
      data: { navigate: notification.navigate },
    }),
  );
});

async function openApp(url) {
  const windows = await self.clients.matchAll({ type: "window" });
  const [openWindow] = windows;
  if (!openWindow) return self.clients.openWindow(url);

  await openWindow.focus();
  return openWindow.navigate(url).catch(() => self.clients.openWindow(url));
}

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(openApp(event.notification.data?.navigate ?? "/"));
});
