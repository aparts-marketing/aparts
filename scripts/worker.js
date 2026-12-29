// Vite supplies a release-specific list of public files. Never cache API responses.
const prefix = "aparts-shell-";
const release = prefix + "__VERSION__";
const files = new Set(__FILES__);
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(release)
      .then((cache) =>
        cache.addAll(
          Array.from(
            files,
            (path) =>
              new Request(path, { cache: "reload", credentials: "omit" }),
          ),
        ),
      )
      .then(() => self.skipWaiting()),
  );
});
// Keep one previous shell for lazy modules in tabs with unfinished work.
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith(prefix) && key !== release)
          .slice(0, -1)
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});
self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (
    request.method !== "GET" ||
    url.origin !== self.location.origin ||
    request.headers.has("range")
  )
    return;
  const route =
    request.mode === "navigate" &&
    !url.pathname.includes(".") &&
    !/^\/(api|auth|_vercel)(\/|$)/.test(url.pathname);
  const key = route ? "/index.html" : url.pathname;
  if (!route && url.search) return;
  if (!files.has(key)) {
    if (
      !route &&
      /^\/assets\/[^/]+-[\w-]+\.(js|css|woff2?|png|svg)$/.test(key)
    ) {
      event.respondWith(previousAsset(request));
    }
    return;
  }
  event.respondWith(serve(request, key, route));
});

async function serve(request, key, route) {
  let cached;
  try {
    cached = await (await caches.open(release)).match(key);
  } catch {
    // Storage may be unavailable even when the network works.
    return fetch(request);
  }
  if (!cached) return fetch(request);
  // Workers can redirect /index.html to /. Navigation requests in manual
  // redirect mode reject a cached response that has followed a redirect.
  if (route && cached.redirected) {
    return new Response(cached.body, {
      status: cached.status,
      statusText: cached.statusText,
      headers: cached.headers,
    });
  }
  return cached;
}

async function previousAsset(request) {
  try {
    const old = (await caches.keys()).find(
      (name) => name.startsWith(prefix) && name !== release,
    );
    if (old) {
      const hit = await caches.match(request, { cacheName: old });
      if (hit) return hit;
    }
  } catch {
    // The network may still be available.
  }
  return fetch(request);
}
