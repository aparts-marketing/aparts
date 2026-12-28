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
      ),
  );
});
// Let open tabs finish on their current version before retiring its assets.
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith(prefix) && key !== release)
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
  if (!files.has(key) || (!route && url.search)) return;
  event.respondWith(
    caches
      .open(release)
      .then(async (cache) => (await cache.match(key)) ?? fetch(request)),
  );
});
