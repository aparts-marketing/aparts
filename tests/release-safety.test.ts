import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { test } from "node:test";

test("Workers assets disallow framing, content sniffing and referrer disclosure", () => {
  const rules = readFileSync("public/_headers", "utf8").split(/^\/\*$/m)[1];
  assert.match(rules, /Content-Security-Policy: .*frame-ancestors 'none'/);
  assert.match(rules, /X-Content-Type-Options: nosniff/);
  assert.match(rules, /Referrer-Policy: no-referrer/);
  assert.match(rules, /Permissions-Policy: .*microphone=\(self\)/);
});
test("offline shell leaves private requests, credentials and mutations to the network", () => {
  const handlers: Record<string, (e: unknown) => void> = {};
  const origin = "https://shop.example";
  runInNewContext(readFileSync("scripts/worker.js", "utf8"), {
    URL,
    __FILES__: ["/index.html", "/assets/main.js"],
    self: {
      location: { origin },
      addEventListener: (event: string, fn: (e: unknown) => void) => {
        handlers[event] = fn;
      },
    },
  });
  for (const path of [
    "/api/products",
    "/auth/callback",
    "https://demo.supabase.co/rest/v1/products",
    "https://demo.supabase.co/storage/v1/object/authenticated/aparts-products/item",
    "/assets/main.js?token=private",
  ]) {
    for (const method of ["GET", "POST"]) {
      handlers.fetch({
        request: {
          url: new URL(path, origin).href,
          mode: "cors",
          method,
          headers: new Headers(),
        },
        respondWith: () => assert.fail(path),
      });
    }
  }
  for (const path of ["/auth/callback", "/api/products"]) {
    handlers.fetch({
      request: {
        url: origin + path,
        mode: "navigate",
        method: "GET",
        headers: new Headers(),
      },
      respondWith: () => assert.fail(path),
    });
  }
});
