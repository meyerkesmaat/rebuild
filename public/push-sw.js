// Loaded into the app's service worker. Shows reminder notifications sent by the scheduled job,
// and opens the app on the right screen when a notification is tapped.
self.addEventListener("push", event => {
  let p = {};
  try { p = event.data ? event.data.json() : {}; } catch (e) { p = { data: { title: "Rebuild", body: event.data ? event.data.text() : "" } }; }
  const d = p.data || p.notification || p;
  const scope = self.registration.scope;
  event.waitUntil(self.registration.showNotification(d.title || "Rebuild Training", {
    body: d.body || "",
    icon: scope + "icons/icon-192.png",
    badge: scope + "icons/favicon.png",
    tag: d.tag || "rebuild",
    renotify: true,
    data: { url: scope + (d.url || "") }
  }));
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || self.registration.scope;
  event.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const c of all) {
      if (c.url.startsWith(self.registration.scope)) { await c.focus(); if ("navigate" in c) await c.navigate(url).catch(() => {}); return; }
    }
    await self.clients.openWindow(url);
  })());
});
