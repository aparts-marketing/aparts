import { test } from "node:test";
import assert from "node:assert/strict";
import { extractVoice, valueOf } from "../src/inventory/voiceDraft.ts";
import worker from "../worker/index.mjs";

test("Malayalam stock labels, digits, prices and zero", () => {
  assert.deepEqual(
    extractVoice(
      "ഫാൻ മോട്ടോർ റീട്ടെയിൽ അഞ്ഞൂറ് ഹോൾസെയിൽ നാനൂറ് സ്റ്റോക്ക് പത്ത് ലോ സ്റ്റോക്ക് ൦",
      true,
    ),
    {
      draft: {
        name: "ഫാൻ മോട്ടോർ",
        retail: "500",
        wholesale: "400",
        qty: "10",
        limit: "0",
      },
      questions: [],
    },
  );
  assert.equal(valueOf("qty", "൧൦"), "10");
  assert.deepEqual(
    extractVoice("Fan motor 10 pieces, retail price 520.25", true).draft,
    { name: "Fan motor", qty: "10", retail: "520.25" },
  );
});
test("Unclear quantities and prices need a reply and never become zero", () => {
  for (const raw of [
    "stock 10 or 12",
    "stock -1",
    "stock 1.5",
    "stock 1 stock 2",
    "stock 5000000000",
    "",
  ]) {
    const result = extractVoice("Motor retail 100 " + raw, true);
    assert.deepEqual(result.questions, ["qty"]);
    assert.equal(result.draft.qty, undefined);
  }
  assert.equal(valueOf("retail", "500.005"), undefined);
  assert.equal(valueOf("qty", "0"), "0");
  assert.deepEqual(extractVoice("stock 10", true).questions, [
    "name",
    "retail",
  ]);
});
test("Staff drafts omit purchase price and owner threshold", () => {
  assert.deepEqual(
    extractVoice("Fan stock 10 retail 500 purchase 300 low stock 2", false)
      .draft,
    { name: "Fan", qty: "10", retail: "500" },
  );
});
test("Voice API checks identity and active role before inference, keeps responses private", async (t) => {
  let active = false,
    calls = 0;
  const env = {
    ASSETS: {
      fetch: async () =>
        Response.json({
          base: "https://demo.supabase.co",
          key: "sb_publishable_demo",
        }),
    },
    AI: {
      run: async (model: string, args: Record<string, string>) => {
        calls++;
        assert.equal(args.language, "ml");
        assert.equal(args.audio, "AQID");
        return { text: "ഫാൻ" };
      },
    },
  };
  let redirectPath = "";
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    assert.equal(init.redirect, "manual");
    if (redirectPath && url.includes(redirectPath))
      return Response.redirect("https://other.example/", 307);
    return url.endsWith("/auth/v1/user")
      ? Response.json({ id: "a" })
      : Response.json([{ id: "a", role: "owner", active }]);
  });
  const request = (auth: string, size = "3") =>
    new Request("https://shop.example/api/product-voice", {
      method: "POST",
      headers: {
        Origin: "https://shop.example",
        Authorization: auth,
        "Content-Type": "audio/webm",
        "Content-Length": size,
      },
      body: new Uint8Array([1, 2, 3]),
    });
  assert.equal((await worker.fetch(request(""), env)).status, 401);
  assert.equal(
    (await worker.fetch(request("Bearer example", "1600000"), env)).status,
    413,
  );
  assert.equal(
    (await worker.fetch(request("Bearer example"), env)).status,
    403,
  );
  assert.equal(calls, 0);
  active = true;
  redirectPath = "/auth/v1/user";
  assert.equal(
    (await worker.fetch(request("Bearer example"), env)).status,
    401,
  );
  redirectPath = "/rest/v1/profiles";
  assert.equal(
    (await worker.fetch(request("Bearer example"), env)).status,
    403,
  );
  assert.equal(calls, 0);
  redirectPath = "";
  const result = await worker.fetch(request("Bearer example"), env);
  assert.equal(result.headers.get("Cache-Control"), "no-store");
  assert.deepEqual(await result.json(), { text: "ഫാൻ" });
  assert.equal(calls, 1);
  for (const [code, overrides] of Object.entries({
    settings: { ASSETS: { fetch: async () => new Response("missing") } },
    binding: { AI: undefined },
    inference: {
      AI: {
        run: async () => {
          throw Error("private");
        },
      },
    },
  })) {
    const failed = await worker.fetch(request("Bearer example"), {
      ...env,
      ...overrides,
    });
    assert.equal(failed.status, 503);
    assert.deepEqual(await failed.json(), { text: "", code });
  }
});
