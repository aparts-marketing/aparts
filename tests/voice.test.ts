import { test } from "node:test";
import assert from "node:assert/strict";
import {
  extractVoice,
  valueOf,
  googleDraft,
} from "../src/inventory/voiceDraft.ts";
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
        assert.equal(args.language, "en");
        assert.equal(args.audio, "AQID");
        return { text: "Fan" };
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
  assert.deepEqual(await result.json(), { text: "Fan" });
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

test("Gemini fields respect role, conflicting amounts, invalid counts and zero", () => {
  const fields = {
    name: "Motor",
    qty: "0",
    purchase: "350",
    retail: "550",
    wholesale: "450",
    limit: "3",
  };
  assert.deepEqual(googleDraft(fields, [], false), {
    draft: { name: "Motor", qty: "0", retail: "550", wholesale: "450" },
    questions: [],
  });
  const parsed = googleDraft({ ...fields, qty: "2.5" }, ["retail"], true);
  assert.deepEqual(parsed.questions, ["retail", "qty"]);
  assert.equal(parsed.draft.retail, undefined);
  assert.equal(parsed.draft.qty, undefined);
});
test("Gemini uses authenticated audio only, respects provider and does not fall back", async (t) => {
  const env = {
    ASSETS: {
      fetch: async () =>
        Response.json({
          base: "https://demo.supabase.co",
          key: "sb_publishable_demo",
        }),
    },
    GEMINI_API_KEY: "secret-test",
  };
  const url = "https://shop.example/api/product-voice?language=ml&field=qty";
  const req = (provider = "gemini") =>
    new Request(url, {
      method: "POST",
      headers: {
        Origin: "https://shop.example",
        Authorization: "Bearer example",
        "Content-Type": "audio/wav",
        "Content-Length": "3",
        "X-Voice-Provider": provider,
      },
      body: new Uint8Array([1, 2, 3]),
    });
  let calls = 0;
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    if (url.startsWith("https://demo.supabase.co/"))
      return Response.json(
        url.includes("/user")
          ? { id: "x" }
          : [{ id: "x", active: true, role: "admin" }],
      );
    calls++;
    assert.equal(new URL(url).hostname, "generativelanguage.googleapis.com");
    assert.equal(
      new Headers(init.headers).get("x-goog-api-key"),
      "secret-test",
    );
    assert.equal(new Headers(init.headers).has("authorization"), false);
    const parts = JSON.parse(String(init.body)).contents[0].parts;
    assert.match(parts[0].text, /product fields in English only/);
    assert.match(parts[0].text, /answer for qty/);
    assert.deepEqual(parts[1].inlineData, {
      mimeType: "audio/wav",
      data: "AQID",
    });
    if (calls === 2) return new Response(null, { status: 429 });
    return Response.json({
      candidates: [
        {
          content: {
            parts: [
              {
                text: JSON.stringify({
                  text: "ten",
                  qty: "10",
                  retail: "",
                  wholesale: "",
                  category: "",
                  name: "",
                  purchase: "55",
                  uncertain: [],
                }),
              },
            ],
          },
        },
      ],
    });
  });
  assert.deepEqual(await (await worker.fetch(new Request(url), env)).json(), {
    provider: "gemini",
  });
  assert.equal((await worker.fetch(req("whisper"), env)).status, 409);
  assert.equal(calls, 0);
  assert.deepEqual(await (await worker.fetch(req(), env)).json(), {
    text: "ten",
    fields: { qty: "10" },
    uncertain: [],
  });
  assert.equal((await worker.fetch(req(), env)).status, 429);
  assert.equal(calls, 2);
});
