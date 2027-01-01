// Build a fresh fictional shop. Never reuse an existing local preview.
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { preview } from "vite";
const run = promisify(execFile);
const outDir = await mkdtemp(join(tmpdir(), "aparts-release-"));
const env = {
  ...process.env,
  VITE_AUTH_MODE: "supabase",
  VITE_SUPABASE_URL: "https://demo.supabase.co",
  VITE_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_dummy",
};
async function check(name, ...args) {
  console.log("Checking", name);
  const result = await run(
    process.execPath,
    ["scripts/check-" + name + ".mjs", ...args],
    { env, timeout: 180000 },
  );
  console.log(result.stdout.trim());
}
let server;
try {
  await run(
    "npm",
    ["run", "build", "--", "--mode", "cloud", "--outDir", outDir],
    { env },
  );
  await check("build", outDir, "--cloud");
  await check("database");
  await check("restore");
  server = await preview({
    configFile: false,
    envDir: false,
    build: { outDir },
    preview: { host: "127.0.0.1", port: 0, strictPort: true },
  });
  env.APARTS_TEST_PORT = String(server.httpServer.address().port);
  for (const name of [
    "inventory-scale",
    "login",
    "access",
    "production",
    "offline",
    "backup",
    "cloud-sales",
    "cloud-reports",
    "cloud-customers",
    "cloud-stock",
    "cloud-product",
    "voice",
    "parts",
    "cloud-purchasing",
    "directories",
  ])
    await check(name);
} finally {
  await server?.close();
  await rm(outDir, { recursive: true, force: true });
}
