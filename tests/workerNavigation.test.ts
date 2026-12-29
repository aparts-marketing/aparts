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
  runInNewContext(readFileSync("scripts/worker.js", "utf8"), {
    URL,
    Response,
    __FILES__: ["/index.html"],
    self: {
      location: { origin },
      addEventListener: (name: string, fn: Function) => (handlers[name] = fn),
    },
    caches: {
      open: async () => {
        if (blocked) throw Error();
        return { match: () => cached };
      },
    },
    fetch: () => new Response("online"),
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
  const page = await navigate();
  assert.equal(page.redirected, false);
  assert.equal(page.headers.get("content-type"), "text/html");
  assert.equal(await page.text(), "offline");
  blocked = true;
  assert.equal(await (await navigate()).text(), "online");
});
