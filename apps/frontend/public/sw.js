/*
 * Abre o app na hora e sem internet. Os dados (previsão e eventos) não passam por aqui:
 * o próprio app guarda a última resposta e mostra quando ela foi atualizada.
 */
const CACHE = "terraradar-v1";
const PAGE = "/";
const MAX_ENTRIES = 60;

const assetsIn = (html) => [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((match) => match[1]);

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      const page = await fetch(PAGE, { cache: "reload" });
      if (!page.ok) throw new Error("Página indisponível");
      await cache.addAll(assetsIn(await page.clone().text()));
      await cache.put(PAGE, page);
      await self.skipWaiting();
    })()
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(names.filter((name) => name !== CACHE).map((name) => caches.delete(name)));
      await self.clients.claim();
    })()
  );
});

async function openPage(request) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request, { signal: AbortSignal.timeout(4000) });
    if (response.ok) await cache.put(PAGE, response.clone());
    if (response.status < 500) return response;
  } catch {
    // Sem internet ou servidor fora: segue para a cópia guardada.
  }
  return (await cache.match(PAGE)) ?? Response.error();
}

async function openAsset(request) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(request);
  if (saved) return saved;
  const response = await fetch(request);
  if (response.ok) {
    await cache.put(request, response.clone());
    const old = (await cache.keys()).filter((key) => new URL(key.url).pathname.startsWith("/assets/"));
    await Promise.all(old.slice(0, Math.max(0, old.length - MAX_ENTRIES)).map((key) => cache.delete(key)));
  }
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== location.origin) return;
  if (request.mode === "navigate" && !url.pathname.startsWith("/api")) {
    event.respondWith(openPage(request));
  } else if (url.pathname.startsWith("/assets/")) {
    event.respondWith(openAsset(request));
  }
});

self.addEventListener("push", (event) => {
  const message = event.data?.json() ?? {};
  event.waitUntil(
    self.registration.showNotification(message.title ?? "Terra Radar", {
      body: message.body,
      tag: message.tag,
      renotify: Boolean(message.tag),
      icon: "/icon-192.png?v=2",
      badge: "/badge.png?v=2",
      lang: "pt-BR",
      data: { url: message.url ?? "/" }
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const { url = "/" } = event.notification.data ?? {};
  event.waitUntil(
    (async () => {
      const [open] = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      if (!open) return self.clients.openWindow(url);
      await open.focus();
      if (url !== "/" && new URL(open.url).pathname !== url) await open.navigate(url);
    })()
  );
});
