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
    async function checkActions(label) {
      const submit = p.getByRole("button", { name: label, exact: true });
      await submit.waitFor();
      for (const width of [320, 360, 390, 430, 768, 1024, 1280, 1440, 320]) {
        await p.setViewportSize({ width, height: width === 360 ? 510 : 740 });
        for (const btn of [
          submit,
          p.getByRole("button", { name: "Cancel", exact: true }),
        ]) {
          await expect(btn).toBeInViewport({ ratio: 1 });
          expect(
            await btn.evaluate((el) => {
              const box = el.getBoundingClientRect();
              return (
                box.height >= 44 &&
                el.contains(
                  document.elementFromPoint(
                    box.x + box.width / 2,
                    box.y + box.height / 2,
                  ),
                )
              );
            }),
          ).toBe(true);
        }
        expect(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
      }
    }
    const changes = [];
    let role = "owner",
      costRequests = 0;
    let state = "empty",
      uploads = 0,
      calls = [];
    await p.route("https://demo.supabase.co/**", (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path.endsWith("/profiles"))
        return route.fulfill({
          json: [{ id: "abc", display_name: "Owner", role, active: true }],
        });
      if (path.endsWith("/categories")) return route.fulfill({ json: [] });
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
                    version: 1,
                    retail: 999,
                    wholesale: 0,
                    photos: [{ position: 0, object_key: "abc/sample" }],
                    inventory: {
                      mode: "counted",
                      version: 1,
                      qty: 2,
                      low_limit: 3,
                    },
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
        if (route.request().method() === "GET")
          return route.fulfill({
            path: "public/sample-photos/ap-1001-1-full.jpg",
            contentType: "image/jpeg",
          });
        uploads++;
        return route.fulfill({ json: { Key: path } });
      }
      if (path.endsWith("/costs")) costRequests++;
      if (path.endsWith("/costs"))
        return route.fulfill({ json: [{ last_unit: 123 }] });
      if (path.endsWith("/cloud_stock_history"))
        return route.fulfill({
          json: [
            {
              id: "m",
              kind: "opening",
              created_at: new Date().toISOString(),
              delta: 2,
            },
          ],
        });
      if (
        path.endsWith("/save_cloud_catalog") &&
        !route.request().postDataJSON().p_product
      ) {
        calls.push(route.request().postDataJSON());
        return route.fulfill({
          status: calls.length === 1 ? 400 : 200,
          json: calls.length === 1 ? { message: "retry" } : { sku: "AP-123" },
        });
      }
      if (
        path.endsWith("/change_cloud_product") ||
        path.endsWith("/save_cloud_catalog")
      ) {
        changes.push(route.request().postDataJSON());
        return route.fulfill({ json: { id: "a", sku: "AP-123" } });
      }
      return route.abort();
    });
    {
      await p.goto(fixtureURL + "/inventory");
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
      await p.getByRole("heading", { name: "Test fan" }).click();
      const dialog = p.getByRole("dialog", { name: "Product details" });
      await expect(dialog.getByRole("img", { name: "Test fan" })).toBeVisible();
      await dialog.getByText("Stock movement history").click();
      await expect(dialog.getByText("+2 pcs")).toBeVisible();
      await dialog.getByLabel("Zoom in").click();
      await dialog.getByLabel("Zoom out").click();
      await dialog.getByText("Edit product").click();
      await dialog
        .getByLabel("Product photo", { exact: true })
        .dispatchEvent("cancel", {
          bubbles: true,
          cancelable: false,
        });
      await expect(
        dialog.getByText(/Low stock threshold · 3 pcs/),
      ).toBeVisible();
      await checkActions("Save changes");
      await dialog.getByRole("combobox").selectOption("new");
      await dialog.getByRole("textbox", { name: "New category" }).fill("Fans");
      await dialog.getByLabel(/Retail price/i).fill("12.30");
      await dialog.getByLabel(/Purchase price/i).fill("5.50");
      await dialog.getByText("+ Add category field").click();
      await dialog.getByLabel("Field name").fill("Brand");
      await dialog.getByLabel("Value", { exact: true }).fill("Example");
      await dialog.getByText("Save changes").click();
      await expect(p.getByText(/Product updated/)).toBeVisible();
      expect(changes[0].p_values.purchase).toBe(550);
      expect(changes[0].p_values.addFields[0].value).toBe("Example");
      expect(changes[0].p_values.retail).toBe(1230);
      await p.getByRole("heading", { name: "Test fan" }).click();
      await dialog.getByText("Edit product").click();
      p.once("dialog", (d) => d.accept());
      await dialog.getByText(/Edit threshold in Update stock/).click();
      await dialog.getByLabel("Low stock threshold").fill("4");
      await dialog.getByLabel(/New total/).fill("9");
      await dialog.getByLabel("Reason").fill("Count");
      await dialog.getByText("Save changes").click();
      await expect(p.getByText(/Stock updated/)).toBeVisible();
      expect(changes[1].p_values.threshold).toBe(4);
      expect(changes[1].p_values.qty).toBe(9);
      await p.getByLabel("Search cloud inventory").fill("456");
      await expect(p.getByText("Test fan")).toHaveCount(0);
      await expect(p.locator("body")).toHaveJSProperty("scrollWidth", 320);
      await p.getByText("Add product").click();
      await checkActions("Save product");
      await p.getByLabel("Product name").fill("Test fan");
      await expect(p.getByText("This product already exists.")).toBeVisible();
      await p.getByLabel("Product name").fill("Fan motor");
      await p
        .getByLabel("Product photo")
        .setInputFiles([
          "public/sample-photos/ap-1001-1-full.jpg",
          "public/sample-photos/ap-1002-1-full.jpg",
        ]);
      await p.getByText("Set as main").click();
      await p.getByText("Crop", { exact: true }).click();
      await p.getByTestId("photo-crop-editor").getByText(/Apply/).click();
      await expect(p.getByTestId("photo-crop-editor")).toHaveCount(0);
      await p.getByLabel("Opening stock").fill("0");
      await p.getByLabel(/Low stock threshold/).fill("3");
      await expect(p.locator("body")).toHaveJSProperty("scrollWidth", 320);
      await p.getByText("Save product").click();
      await expect(p.getByText(/Save not confirmed/)).toBeVisible();
      await p.getByText("Save product").click();
      await expect(p.getByText(/Product saved/)).toBeVisible();
      expect(uploads).toBe(2);
      expect(calls.length).toBe(2);
      expect(calls[0]).toEqual(calls[1]);
      expect(calls[0].p_values.threshold).toBe(3);
      expect(calls[0].p_values.qty).toBe(0);
      expect(calls[0].p_values.photos).toHaveLength(2);
      expect(calls[0].p_values.name).toBe("Fan motor");
      expect(calls[0].p_values.photos[0]).toBe("abc/" + calls[0].p_command);
      await expect(p.getByText("Demo inventory", { exact: true })).toHaveCount(
        0,
      );
      await p.setViewportSize({ width: 1280, height: 937 });
      await p.goto(fixtureURL + "/inventory/new");
      const threshold = p.getByLabel(/Low stock threshold/);
      await threshold.waitFor();
      const box = await threshold.boundingBox();
      const save = await p
        .getByRole("button", { name: "Save product" })
        .boundingBox();
      expect(box.y + box.height).toBeLessThanOrEqual(save.y - 8);
      for (const width of [320, 360, 390, 430]) {
        await p.setViewportSize({ width, height: width === 360 ? 510 : 740 });
        await threshold.focus();
        await threshold.evaluate((el) =>
          el.scrollIntoView({ block: "center" }),
        );
        await expect(threshold).toBeInViewport({ ratio: 1 });
        await threshold.click({ trial: true });
        const inputBox = await threshold.boundingBox();
        const actions = await p
          .getByRole("button", { name: "Save product" })
          .boundingBox();
        expect(inputBox.y + inputBox.height).toBeLessThanOrEqual(actions.y - 8);
      }
      await p.goto(fixtureURL + "/inventory");
      await p.getByRole("heading", { name: "Test fan" }).waitFor();
      const ownerRequests = costRequests;
      expect(ownerRequests).toBeGreaterThan(0);
      role = "admin";
      await p.reload();
      await p.getByRole("heading", { name: "Test fan" }).click();
      await dialog.getByText("Edit product").click();
      await expect(dialog.getByLabel(/Purchase price/i)).toHaveCount(0);
      await dialog.getByText("Crop", { exact: true }).click();
      await p.getByTestId("crop-cancel").click();
      await expect(dialog.getByLabel("Product name")).toBeVisible();
      await dialog.getByText("Save changes").click();
      await expect(p.getByText(/Product updated/)).toBeVisible();
      expect(changes.at(-1).p_values).not.toHaveProperty("purchase");
      expect(costRequests).toBe(ownerRequests);
      await p.goto(fixtureURL + "/inventory/new");
      await checkActions("Save product");
      await expect(p.getByLabel(/Purchase price/i)).toHaveCount(0);
      await p.getByLabel("Stock tracking").selectOption("manual");
      await p.getByLabel("Opening status").selectOption("Medium");
      await expect(p.getByLabel("Opening stock")).toHaveCount(0);
      await p.getByRole("button", { name: "Cancel", exact: true }).click();
      await expect(p.getByLabel("Search cloud inventory")).toBeVisible();
      console.log("Passed");
    }
  } finally {
    await browser.close();
  }
})();
