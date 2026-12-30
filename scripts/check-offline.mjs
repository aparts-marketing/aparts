import { fixtureURL } from "./fixture-url.mjs";
import { chromium, expect } from "@playwright/test";
import { existsSync } from "node:fs";
(async () => {
  const browser = await chromium.launch({
    executablePath: existsSync("/usr/bin/chromium")
      ? "/usr/bin/chromium"
      : undefined,
  });
  try {
    const p = await browser.newPage({ viewport: { width: 320, height: 740 } });
    p.setDefaultTimeout(10000);
    await p.addInitScript(() =>
      localStorage.setItem(
        "sb-demo-auth-token",
        JSON.stringify({
          access_token: "fake",
          refresh_token: "fake",
          expires_at: Math.floor(Date.now() / 1000) + 3600,
          user: { id: "abc", email: "owner@example.com" },
        }),
      ),
    );
    const calls = [];
    let role = "owner";
    const staffRequests = [];
    let uploads = 0;
    const products = [
      {
        id: "p",
        name: "Pump",
        sku: "AP-1001",
        retail: 12000,
        wholesale: 11000,
        inventory: { mode: "counted", qty: 10, version: 1 },
        costs: { quality: "known", avg_unit: 10000 },
      },
    ];
    await p.context().route("https://demo.supabase.co/**", (route) => {
      const req = route.request(),
        path = new URL(req.url()).pathname.split("/").pop();
      if (role === "admin") staffRequests.push(decodeURIComponent(req.url()));
      if (path === "profiles")
        return route.fulfill({
          json: [{ id: "abc", role, active: true, display_name: "Owner" }],
        });
      if (req.url().includes("/storage/")) {
        uploads++;
        return route.fulfill({ json: { Key: path } });
      }
      if (path === "sync_cloud_command") {
        calls.push(req.postDataJSON());
        if (calls.length === 1)
          return route.fulfill({
            status: 503,
            json: { message: "lost response" },
          });
        if (calls.at(-1).p_kind === "catalog")
          return route.fulfill({
            json: { id: "saved-product", sku: "AP-2345" },
          });
        return route.fulfill({ json: { id: "bill", number: "INV-1" } });
      }
      return route.fulfill({
        json:
          path === "verify_sync_device"
            ? true
            : path === "products"
              ? products
              : [],
      });
    });
    const url = fixtureURL;
    const pass = "test device passphrase";
    const click = (t) =>
      p.getByText(t, { exact: true }).filter({ visible: true }).first().click();
    p.on("pageerror", console.error);
    try {
      await p.goto(url + "/sync");
      await p.getByLabel("Device passphrase").fill(pass);
      await p.getByLabel("Repeat passphrase").fill(pass);
      await click("Prepare offline data");
      await p.getByText("0 pending").waitFor();
      await p.waitForFunction(() => !!navigator.serviceWorker.controller);
      await p.context().setOffline(true);
      await click("Billing");
      await click("+ Pump · AP-1001");
      await click("Review bill");
      await click("Complete sale");
      await p.getByText("1 pending").waitFor();
      expect(calls).toHaveLength(0);
      await p.reload();
      await p.getByLabel("Device passphrase").fill("wrong password");
      await click("Unlock");
      await p.getByText(/Unable to unlock/).waitFor();
      await p.getByLabel("Device passphrase").fill(pass);
      await click("Unlock");
      await p.getByText("1 pending").waitFor();
      expect(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await p.context().setOffline(false);
      await p.getByText(/INV-1/).waitFor();
      expect(calls).toHaveLength(2);
      expect(calls[0]).toEqual(calls[1]);
      await p.getByText("0 pending").waitFor();
      await p.getByRole("button", { name: "Sync now", exact: true }).waitFor();
      await p.context().setOffline(true);
      await click("Open inventory");
      await click("Add product");
      await p.getByLabel("Product name").fill("Fan motor");
      await p
        .getByLabel("Product photo")
        .setInputFiles("public/sample-photos/ap-1001-1-full.jpg");
      await p.getByLabel(/Retail price/i).fill("150");
      await p.getByLabel("Opening stock").fill("2");
      await click("Save product");
      await p.getByText(/Product saved/).waitFor();
      expect(uploads).toBe(0);
      await click("Billing");
      await p.getByText(/\+ Fan motor · TEMP-/).click();
      await click("Review bill");
      await click("Complete sale");
      await p.getByText("2 pending").waitFor();
      await p.context().setOffline(false);
      await p.getByText("0 pending").waitFor();
      // The last acknowledgement precedes the owner catalog refresh. Finish that session before changing roles.
      await p.getByRole("button", { name: "Sync now", exact: true }).waitFor();
      expect(uploads).toBe(1);
      expect(calls[2].p_kind).toBe("catalog");
      expect(calls[3].p_input.values.lines[0].product_id).toBe("saved-product");
      role = "admin";
      await p.reload();
      await p.getByLabel("Device passphrase").fill("another device passphrase");
      await p.getByLabel("Repeat passphrase").fill("another device passphrase");
      await click("Prepare offline data");
      await p.getByText("0 pending").waitFor();
      expect(staffRequests.some((r) => r.includes("/products?"))).toBe(true);
      expect(staffRequests.some((r) => /costs|accounts|ledger/.test(r))).toBe(
        false,
      );
      await expect(p.getByText(/INV-1/)).toHaveCount(0);
      console.log(
        "Mobile checkout, locked reload, replay, photo dependencies and admin scope passed.",
      );
    } catch (e) {
      console.log(await p.locator("body").innerText());
      throw e;
    }
  } finally {
    await browser.close();
  }
})();
