import { defineConfig } from "@playwright/test";
import { existsSync } from "node:fs";
export default defineConfig({
  testDir: "tests",
  testMatch: "**/*.spec.ts",
  timeout: 15000,
  use: {
    baseURL: "http://127.0.0.1:5190",
    viewport: { width: 360, height: 740 },
    launchOptions: {
      executablePath: existsSync("/usr/bin/chromium")
        ? "/usr/bin/chromium"
        : undefined,
    },
  },
  webServer: [
    {
      command:
        "npm run dev -- --port 5194 --host 127.0.0.1 --strictPort --bypass-lock",
      url: "http://127.0.0.1:5194/customers-preview.html",
    },
    {
      command:
        "npm run build && npm run preview -- --port 5190 --host 127.0.0.1 --strictPort --bypass-lock",
      url: "http://127.0.0.1:5190",
    },
  ],
});
