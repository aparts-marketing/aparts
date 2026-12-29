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
      .then(async () => {
        // A deployment can change while the browser is downloading this shell.
        const cache = await caches.open(release);
        const html = await cache.match("/index.html");
        if (!html || !(await html.text()).includes("__ENTRY__")) {
          await caches.delete(release);
          throw Error("Incomplete APARTS release");
        }
        return self.skipWaiting();
      }),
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
    (url.pathname === "/index.html" || !url.pathname.includes(".")) &&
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
  event.respondWith(route ? navigate() : serve(request, key));
});

// Only use an installed HTML file when the network cannot serve the app.
// Never write a new document into an older release's cache.
async function navigate() {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);
  let response;
  try {
    // Passing fetch options changes a navigation into a same-origin subrequest.
    // Workers only applies SPA fallback to navigations, so fetch the static root.
    // React Router still sees the original path, query and fragment.
    response = await fetch("/", {
      mode: "same-origin",
      redirect: "error",
      cache: "no-store",
      signal: controller.signal,
    });
    if (response.ok || (response.status < 500 && response.status !== 408))
      return response;
  } catch {
    // Offline or timed out.
  } finally {
    clearTimeout(timeout);
  }
  try {
    const cached = await (await caches.open(release)).match("/index.html");
    if (cached) {
      // Cloudflare redirects /index.html to /. Manual navigation cannot
      // consume a cached response with a redirect chain.
      return cached.redirected
        ? new Response(cached.body, {
            status: cached.status,
            statusText: cached.statusText,
            headers: cached.headers,
          })
        : cached;
    }
  } catch {
    // Storage may be disabled or evicted.
  }
  return (
    response ??
    new Response(
      '<!doctype html><html lang="en"><meta name="viewport" content="width=device-width, initial-scale=1"><title>APARTS</title><main style="font:16px system-ui;padding:2rem"><h1>APARTS</h1><p>Check your connection and try again.</p><button onclick="location.reload()" style="font:inherit;padding:12px 24px">Retry</button></main></html>',
      {
        status: 503,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "no-store",
        },
      },
    )
  );
}

async function serve(request, key) {
  try {
    const cached = await (await caches.open(release)).match(key);
    if (cached) return cached;
  } catch {
    // Online assets can still load if storage is unavailable.
  }
  return fetch(request);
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
