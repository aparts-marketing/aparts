import { offlineShell } from "./scripts/buildWorker.ts";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss(), offlineShell()],
  build: {
    rollupOptions: {
      input: {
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
});
