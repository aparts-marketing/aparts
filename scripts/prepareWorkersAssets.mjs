import { accessSync, constants, rmSync, writeFileSync } from "node:fs";

// Keep the Pages rewrite in public/; Workers provides SPA fallback itself.
accessSync("dist/index.html", constants.R_OK);
rmSync("dist/_redirects", { force: true });

// Same public project settings as the browser. Never copy other environment keys.
const base = process.env.VITE_SUPABASE_URL?.trim().replace(/\/$/, "");
const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
if (
  base &&
  /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(base) &&
  key?.startsWith("sb_publishable_")
)
  writeFileSync("dist/voice-settings.json", JSON.stringify({ base, key }));
