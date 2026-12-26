// Service worker of the reminders: shows the notification and opens the app on a tap.
// No `fetch` handler on purpose: nothing is cached, the app always comes from the network.

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let message = {};
  try {
    message = event.data ? event.data.json() : {};
  } catch {
    // Unreadable message: a notification must be shown all the same, or iOS drops the subscription.
  }
  event.waitUntil(
    self.registration.showNotification(message.title || "Daily Lingua", {
      body: message.body || "Ta mission du jour t’attend.",
      icon: "/icon/192",
      lang: "fr",
      tag: message.tag || "daily", // replaces the previous notification with the same tag
      data: { url: message.url || "/mission" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || "/", self.location.origin).href;
  event.waitUntil(
    (async () => {
      const [open] = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      if (!open) return self.clients.openWindow(url);
      await open.focus().catch(() => {}); // refused in the background by some browsers: navigate anyway
      // Navigating a page this worker does not control is refused: open a new one then.
      return open.navigate(url).catch(() => self.clients.openWindow(url));
    })(),
  );
});
