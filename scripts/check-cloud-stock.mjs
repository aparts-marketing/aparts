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
    p.setDefaultTimeout(20000);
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
    const writes = [];
    const fan = {
      id: "fan",
      sku: "AP-1001",
      name: "Fan",
      inventory: {
        version: 1,
        mode: "counted",
        qty: 2,
        low_limit: 2,
        level: null,
      },
    };
    await p.route("https://demo.supabase.co/**", (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path.endsWith("/profiles"))
        return route.fulfill({
          json: [
            { id: "abc", display_name: "Owner", role: "owner", active: true },
          ],
        });
      if (path.endsWith("/products"))
        return route.fulfill({
          json: [
            fan,
            {
              ...fan,
              id: "b",
              sku: "AP-1002",
              name: "Motor",
              inventory: { ...fan.inventory, qty: -1 },
            },
          ],
        });
      if (path.endsWith("/cloud_stock_feed"))
        return route.fulfill({
          json: [
            {
              id: "case",
              product_id: "fan",
              name: "Fan",
              sku: fan.sku,
              created_at: new Date().toISOString(),
              remaining: 1,
              qty: 2,
              kind: "damage",
              delta: -2,
              reason: "Bent",
            },
          ],
        });
      if (path.endsWith("/post_cloud_stock")) {
        writes.push(route.request().postDataJSON());
        return route.fulfill({ json: {} });
      }
      return route.fulfill({ json: [] });
    });
    await p.goto(fixtureURL + "/stock-adjustments");
    const click = (name) => p.getByText(name, { exact: true }).first().click();
    const fit = async () =>
      expect(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    await p.getByText("Fan", { exact: true }).waitFor();
    await fit();
    await click("Negative 1");
    await expect(p.getByText("Fan", { exact: true })).toHaveCount(0);
    await click("Reconcile");
    await click("Motor");
    await p.getByLabel("Physical count").fill("0");
    await p.getByLabel("Reason").fill("Verified");
    await fit();
    await click("Save change");
    await p.getByText("AP-1002 · Stock saved").waitFor();
    expect(writes[0].p_action).toBe("reconcile");
    expect(writes[0].p_values.qty).toBe(0);
    await click("Damaged");
    await click("Resolve damage →");
    await p.getByLabel("Quantity").fill("1");
    await p.getByLabel("Reason").fill("Verified");
    await click("Save change");
    expect(writes.length).toBe(1);
    await p.getByRole("checkbox").check();
    await click("Save change");
    await p.getByText("AP-1001 · Stock saved").waitFor();
    expect(writes[1].p_values.inspected).toBe(true);
    await click("Movements");
    await p.getByText("Bent").waitFor();
    await p.getByLabel("Movement type").selectOption("damage");
    await p.getByLabel("To", { exact: true }).fill("2000-01-01");
    await expect(p.getByText("Bent")).toHaveCount(0);
    await p.getByLabel("To", { exact: true }).fill("");
    await p.getByText("Bent").waitFor();
    await fit();
    console.log("Cloud stock mobile checks passed");
  } finally {
    await browser.close();
  }
})();
