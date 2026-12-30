import { fixtureURL } from "./fixture-url.mjs";
import { chromium, expect } from "@playwright/test";
import { existsSync } from "node:fs";
import { tables, unseal } from "../src/backup/archive.ts";
const browser = await chromium.launch({
  executablePath: existsSync("/usr/bin/chromium")
    ? "/usr/bin/chromium"
    : undefined,
});
const base = fixtureURL;
const actor = crypto.randomUUID(),
  item = crypto.randomUUID();
const password = "fixture archive password";
const calls = [];
let role = "owner";
const created = new Date().toISOString();
const photo = actor + "/" + crypto.randomUUID();
const snapshot = {
  created,
  actor,
  sku: "1023",
  invoice: "1",
  tables: {
    ...Object.fromEntries(tables.map((t) => [t, "[]"])),
    profiles: JSON.stringify([{ id: actor, active: true, role }]),
    photos: JSON.stringify([{ id: crypto.randomUUID(), object_key: photo }]),
  },
};
async function phone() {
  const p = await browser.newPage({ viewport: { width: 320, height: 740 } });
  p.setDefaultTimeout(12000);
  p.on("pageerror", console.error);
  await p.addInitScript(
    (id) =>
      localStorage.setItem(
        "sb-demo-auth-token",
        JSON.stringify({
          access_token: "fake",
          refresh_token: "fake",
          expires_at: Math.floor(Date.now() / 1000) + 3600,
          user: { id, email: "fixture@example.com" },
        }),
      ),
    actor,
  );
  await p.route("https://demo.supabase.co/**", (r) => {
    const path = new URL(r.request().url()).pathname.split("/").pop();
    if (path === "sync_cloud_command") calls.push(r.request().postDataJSON());
    if (r.request().url().includes("/storage/"))
      return r.fulfill({
        path: "public/sample-photos/ap-1001-1-full.jpg",
        contentType: "image/jpeg",
      });
    return r.fulfill({
      json:
        {
          profiles: [{ id: actor, active: true, role, display_name: "Shop" }],
          devices: { id: actor },
          verify_sync_device: true,
          owner_archive: snapshot,
          sync_cloud_command: { id: "bill", number: "INV-1" },
          products: [
            {
              id: item,
              name: "Pump",
              sku: "AP-1001",
              inventory: { version: 1, qty: 10, mode: "counted" },
              retail: 12000,
              costs: null,
            },
          ],
        }[path] ?? [],
    });
  });
  await p.goto(base + "/sync");
  await p.getByLabel("Device passphrase").fill("local phone password");
  await p.getByLabel("Repeat passphrase").fill("local phone password");
  await p.getByText("Prepare offline data").click();
  await p.getByText("0 pending").waitFor();
  await p.waitForFunction(() => !!navigator.serviceWorker.controller);
  return p;
}
async function save(p) {
  await p.getByLabel("Backup passphrase").fill(password);
  await p.getByLabel("Repeat passphrase").fill(password);
  await p.getByText("Create backup").click();
  const [download] = await Promise.all([
    p.waitForEvent("download"),
    p.getByText("Download encrypted file").click(),
  ]);
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBe(true);
  return download.path();
}
async function check(p, file, secret = password) {
  await p.getByLabel("Backup file").setInputFiles(file);
  await p.getByLabel("Backup passphrase").fill(secret);
  await p.getByText("Verify file").click();
  await p
    .getByText(secret === password ? /File verified/ : /Could not verify/)
    .waitFor();
}
let p;
try {
  p = await phone();
  await p.goto(base + "/backup");
  await p.getByText("Unlock", { exact: true }).waitFor();
  await p.getByLabel("Device passphrase").fill("local phone password");
  await p.getByText("Unlock", { exact: true }).click();
  const cloud = await save(p);
  await p.getByRole("button", { name: "Restore", exact: true }).click();
  await check(p, cloud, "not the same password");
  await check(p, cloud);
  await p.getByText(/records · 1 photo/).waitFor();
  await p.context().setOffline(true);
  await p
    .getByText("Billing", { exact: true })
    .filter({ visible: true })
    .first()
    .click();
  await p.getByText("+ Pump · AP-1001").click();
  await p.getByText("Review bill", { exact: true }).click();
  await p.getByText("Complete sale").click();
  await p.getByText("1 pending").waitFor();
  await p.goto(base + "/backup");
  await p.getByLabel("Device passphrase").fill("local phone password");
  await p.getByText("Unlock", { exact: true }).click();
  await p.getByText("Emergency", { exact: true }).click();
  const pending = await save(p);
  await p.getByRole("button", { name: "Restore", exact: true }).click();
  await check(p, pending);
  await expect(p.getByText("Restore and sync", { exact: true })).toBeDisabled();
  const source = await unseal(
    new Blob([await (await import("node:fs/promises")).readFile(pending)]),
    password,
  );
  p = await phone();
  await p.goto(base + "/backup");
  await p.getByLabel("Device passphrase").fill("local phone password");
  await p.getByText("Unlock", { exact: true }).click();
  await p.getByRole("button", { name: "Restore", exact: true }).click();
  await check(p, pending);
  expect(calls).toHaveLength(0);
  p.once("dialog", (d) => d.accept());
  await p.getByText("Restore and sync", { exact: true }).click();
  await expect.poll(() => calls.length).toBe(1);
  expect(calls[0].p_command).toBe(source.jobs[0].id);
  expect(calls[0].p_device).toBe(source.jobs[0].device);
  role = "admin";
  await p.reload();
  await p.getByTestId("access-denied-page").waitFor();
  await expect(p.getByText("Create backup")).toHaveCount(0);
  console.log(
    "Cloud backup, wrong passphrase, offline export and second-device recovery passed",
  );
} catch (e) {
  if (p) console.error(await p.locator("body").innerText());
  throw e;
} finally {
  await browser.close();
}
