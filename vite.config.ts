import { offlineShell } from "./scripts/buildWorker.ts";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  const live = env.VITE_AUTH_MODE === "supabase";
  if (
    !live &&
    (mode === "cloud" ||
      process.env.WORKERS_CI === "1" ||
      process.env.CF_PAGES === "1" ||
      (env.VITE_AUTH_MODE && env.VITE_AUTH_MODE !== "demo"))
  )
    throw Error("Set VITE_AUTH_MODE=supabase for cloud builds");
  if (
    live &&
    (!/^https:\/\/[^/\s]+\/?$/.test(env.VITE_SUPABASE_URL) ||
      !/^sb_publishable_[a-zA-Z0-9_-]+$/.test(
        env.VITE_SUPABASE_PUBLISHABLE_KEY,
      ))
  )
    throw Error("Missing or invalid Supabase URL or publishable key");
  return {
    define: {
      "import.meta.env.VITE_BUILD_LABEL": JSON.stringify(
        (
          process.env.WORKERS_CI_COMMIT_SHA ||
          process.env.CF_PAGES_COMMIT_SHA ||
          ""
        ).slice(0, 8) ||
          new Date().toISOString().slice(0, 16).replace("T", " ") + " UTC",
      ),
    },
    plugins: [react(), tailwindcss(), offlineShell(live)],
    build: {
      copyPublicDir: !live,
      rollupOptions: {
        input: live
          ? { main: "index.html" }
          : {
              main: "index.html",
              prototype: "prototype.html",
              "design-system": "design-system.html",
              "logo-concepts": "logo-concepts.html",
              "logo-final": "logo-final.html",
              branding: "branding.html",
              layout: "layout.html",
              "stock-management-preview": "stock-management-preview.html",
              "billing-preview": "billing-preview.html",
              "sales-preview": "sales-preview.html",
              "reports-preview": "reports-preview.html",
              "sales-returns-preview": "sales-returns-preview.html",
            },
      },
    },
  };
});
