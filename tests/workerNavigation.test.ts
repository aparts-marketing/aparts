import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

test("navigation handles redirected HTML and unavailable cache storage", async () => {
  const handlers: Record<string, Function> = {};
  const origin = "https://shop.example";
  const cached = new Response("offline", {
    headers: { "content-type": "text/html" },
  });
  Object.defineProperty(cached, "redirected", { value: true });
  let blocked = false;
  let status = 200;
  runInNewContext(readFileSync("scripts/worker.js", "utf8"), {
    URL,
    AbortController,
    setTimeout,
    clearTimeout,
    Response,
    __FILES__: ["/index.html"],
    self: {
      location: { origin },
      addEventListener: (name: string, fn: Function) => (handlers[name] = fn),
    },
    caches: {
      open: async () => {
        if (blocked) throw Error();
        return {
          match: () => {
            const copy = cached.clone();
            Object.defineProperty(copy, "redirected", { value: true });
            return copy;
          },
        };
      },
    },
    fetch: (path: string, options: RequestInit) => {
      assert.equal(path, "/");
      assert.equal(options.cache, "no-store");
      if (!status) throw Error("Offline");
      return new Response("online", { status });
    },
  });
  function navigate() {
    return new Promise<Response>((resolve) =>
      handlers.fetch({
        request: {
          mode: "navigate",
          headers: new Headers(),
          method: "GET",
          url: origin + "/inventory",
        },
        respondWith: resolve,
      }),
    );
  }
  assert.equal(await (await navigate()).text(), "online");
  status = 503;
  assert.equal(await (await navigate()).text(), "offline");
  status = 0;
  const page = await navigate();
  assert.equal(page.redirected, false);
  assert.equal(page.headers.get("content-type"), "text/html");
  assert.equal(await page.text(), "offline");
  blocked = true;
  assert.match(await (await navigate()).text(), /Retry/);
  status = 200;
  assert.equal(await (await navigate()).text(), "online");
});
