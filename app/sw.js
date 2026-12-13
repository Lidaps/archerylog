const prefix = "ArcheryLog:" + self.registration.scope + ":",
  cacheName = prefix + "1.0.0";
const assets =
  "./ index.html manifest.webmanifest 180.png 192.png 512.png mask.png style.css main.js input.js db.js training.js stats.js analysis.js target.js pdf.js pdf-lib.js settings.js transfer.js ui.js".split(
    " ",
  );
self.oninstall = (e) =>
  e.waitUntil(caches.open(cacheName).then((cache) => cache.addAll(assets)));
self.onmessage = (e) => {
  if (e.data === "activate") e.waitUntil(self.skipWaiting());
};
self.onactivate = (e) =>
  e.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith(prefix) && key !== cacheName)
          await caches.delete(key);
      await self.clients.claim();
    })(),
  );
self.onfetch = (e) => {
  if (e.request.method === "GET")
    e.respondWith(
      caches
        .open(cacheName)
        .then(
          async (cache) =>
            (await cache.match(e.request, { ignoreSearch: true })) ||
            fetch(e.request),
        ),
    );
};
