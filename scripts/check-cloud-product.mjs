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
    let state = "empty",
      uploads = 0,
      calls = [];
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
          status: state === "error" ? 403 : 200,
          json:
            state === "rows"
              ? [
                  {
                    id: "a",
                    sku: "AP-123",
                    name: "Test fan",
                    inventory: { mode: "counted", qty: 2, low_limit: 3 },
                  },
                  {
                    id: "b",
                    name: "Test AC",
                    sku: "AP-456",
                    inventory: { mode: "manual", level: "Medium" },
                  },
                ]
              : [],
        });
      if (path.includes("/storage/v1/object/")) {
        uploads++;
        return route.fulfill({ json: { Key: path } });
      }
      if (path.endsWith("/create_cloud_product")) {
        calls.push(route.request().postDataJSON());
        return route.fulfill({
          status: calls.length === 1 ? 400 : 200,
          json: calls.length === 1 ? { message: "retry" } : { sku: "AP-123" },
        });
      }
      return route.abort();
    });
    {
      await p.goto("http://127.0.0.1:5197/inventory");
      await expect(
        p.getByText("No active products in cloud inventory."),
      ).toBeVisible({ timeout: 12000 });
      state = "error";
      await p.getByText("Refresh", { exact: true }).click();
      await expect(p.getByText(/Could not load cloud inventory/)).toBeVisible();
      state = "rows";
      await p.getByText("Retry", { exact: true }).click();
      await expect(p.getByText("2 in stock · Low stock")).toBeVisible();
      await expect(p.getByText("Medium", { exact: true })).toBeVisible();
      await p.getByLabel("Search cloud inventory").fill("456");
      await expect(p.getByText("Test fan")).toHaveCount(0);
      await expect(p.locator("body")).toHaveJSProperty("scrollWidth", 320);
      await p.getByText("Add cloud product").click();
      await p.getByLabel("Product name").fill("Test fan");
      await expect(p.getByText("This product already exists.")).toBeVisible();
      await p.getByLabel("Product name").fill("Fan motor");
      await p
        .getByLabel("Product photo")
        .setInputFiles("public/sample-photos/ap-1001-1-full.jpg");
      await p.getByLabel("Opening stock").fill("0");
      await expect(p.locator("body")).toHaveJSProperty("scrollWidth", 320);
      await p.getByText("Save product").click();
      await expect(p.getByText(/Save not confirmed/)).toBeVisible();
      await p.getByText("Save product").click();
      await expect(p.getByText(/Product saved/)).toBeVisible();
      expect(uploads).toBe(1);
      expect(calls.length).toBe(2);
      expect(calls[0]).toEqual(calls[1]);
      expect(calls[0].p_qty).toBe(0);
      await p.getByText("Demo inventory", { exact: true }).click();
      await expect(p.getByText(/Sample data only. Changes/)).toBeVisible();
      console.log("Passed");
    }
  } finally {
    await browser.close();
  }
})();
