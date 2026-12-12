const SHELL_PREFIX = "nar-mobile-shell-";
const SHELL_CACHE = "nar-mobile-shell-v1.1.2";
const SHELL_ASSETS = [
  "./",
  "./index.html",
  "./styles.css",
  "./app.js",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(SHELL_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k.startsWith(SHELL_PREFIX) && k !== SHELL_CACHE)
          .map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  // Private GitHub API & local data are NEVER cached by Service Worker (always network-only for strict freshness & security)
  if (url.hostname === "api.github.com" || url.pathname.includes("/data/")) {
    event.respondWith(fetch(event.request, { cache: "no-store" }));
    return;
  }
  // Same-origin isolation guard: only handle static shell assets within NAR app scope
  const scopePath = new URL(self.registration.scope).pathname;
  if (url.origin !== self.location.origin || !url.pathname.startsWith(scopePath)) {
    return;
  }
  event.respondWith(
    caches.match(event.request, { cacheName: SHELL_CACHE }).then((cached) => cached || fetch(event.request))
  );
});
