import { readProduct } from "./gemini.mjs";
// The client can submit a voice note, never a model, service URL or database command.
const maxBytes = 1500000;
function respond(status, text = "", code) {
  return Response.json(
    { text, code },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== "/api/product-voice") return env.ASSETS.fetch(request);
    const keyGoogle = env.GEMINI_API_KEY?.trim();
    const provider = keyGoogle ? "gemini" : "whisper";
    if (request.method === "GET")
      return Response.json(
        { provider },
        { headers: { "Cache-Control": "no-store" } },
      );
    if (request.method !== "POST") return respond(405);
    const authorization = request.headers.get("Authorization");
    if (
      request.headers.get("Origin") !== url.origin ||
      !authorization?.startsWith("Bearer ")
    )
      return respond(401);
    if (
      !/^audio\/(webm|ogg|mp4|mpeg|wav|x-wav|x-m4a|aac)(;|$)/i.test(
        request.headers.get("Content-Type") || "",
      )
    )
      return respond(415);
    const size = Number(request.headers.get("Content-Length"));
    if (!size || size > maxBytes) return respond(413);
    let stage = "settings";
    try {
      const config = await env.ASSETS.fetch(
        new URL("/voice-settings.json", url).href,
      );
      const { base, key } = await config.json();
      if (
        !/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(base) ||
        !key.startsWith("sb_publishable_")
      )
        return respond(503, "", stage);
      stage = "auth";
      const get = (path) =>
        fetch(base + path, {
          headers: { Authorization: authorization, apikey: key },
          // workerd rejects "error" without a compatibility flag. Never
          // forward the bearer token on redirects. Both checks require 2xx.
          redirect: "manual",
          signal: AbortSignal.timeout(8000),
        });
      const user = await get("/auth/v1/user");
      if (!user.ok) return respond(401);
      const { id } = await user.json();
      if (!id) return respond(401);
      const profiles = await get(
        "/rest/v1/profiles?select=id,active,role&id=eq." +
          encodeURIComponent(id),
      );
      if (!profiles.ok) return respond(403);
      const [profile] = await profiles.json();
      if (
        profile?.id !== id ||
        !profile.active ||
        !["owner", "admin"].includes(profile.role)
      )
        return respond(403);
      // Never forward audio to a provider different from the one shown on screen.
      if ((request.headers.get("X-Voice-Provider") ?? "whisper") !== provider)
        return respond(409);
      if (!keyGoogle && !env.AI?.run) return respond(503, "", "binding");
      const bytes = new Uint8Array(await request.arrayBuffer());
      if (bytes.length !== size) return respond(413);
      let binary = "";
      for (let i = 0; i < size; i += 8192)
        binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
      if (keyGoogle) {
        stage = "google";
        const { status, ...body } = await readProduct(
          keyGoogle,
          btoa(binary),
          request.headers.get("Content-Type").split(";")[0].toLowerCase(),
          url.searchParams.get("language"),
          url.searchParams.get("field"),
          profile.role === "owner",
        );
        return Response.json(body, {
          status,
          headers: { "Cache-Control": "no-store" },
        });
      }
      stage = "inference";
      const result = await env.AI.run("@cf/openai/whisper-large-v3-turbo", {
        audio: btoa(binary),
        language: url.searchParams.get("language") === "en" ? "en" : "ml",
        task: "transcribe",
      });
      const text = result.text?.trim();
      return text ? respond(200, text.slice(0, 1000)) : respond(422);
    } catch (error) {
      if (error?.status === 429) return respond(429);
      return respond(503, "", stage);
    }
  },
};
