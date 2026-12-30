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
    const calls = [];
    const products = [
      {
        id: "p",
        name: "Pump",
        sku: "AP-1001",
        retail: 12000,
        wholesale: 11000,
        inventory: { mode: "counted", qty: 10 },
        costs: { quality: "known", avg_unit: 10000 },
      },
    ];
    const sales = [],
      returns = [],
      ledger = [];
    await p.route("https://demo.supabase.co/**", (route) => {
      const req = route.request(),
        path = new URL(req.url()).pathname.split("/").pop();
      if (path === "profiles")
        return route.fulfill({
          json: [
            { id: "abc", role: "owner", active: true, display_name: "Owner" },
          ],
        });
      if (path === "post_cloud_sale") {
        const { p_action: a, p_values: v, p_command: id } = req.postDataJSON();
        calls.push([a, v, id]);
        if (calls.length === 1)
          return route.fulfill({
            status: 503,
            json: { message: "Unavailable" },
          });
        if (a === "sale") {
          sales.push({
            id: "s",
            number: "INV-1",
            sold_at: new Date().toISOString(),
            status: "posted",
            channel: v.channel,
            discount: v.discount,
            rounding: 0,
            net: v.net,
            snapshot: { paid: v.paid, method: v.method, name: v.name },
            sale_lines: [
              {
                id: "l",
                product_id: "p",
                item_name: "Pump",
                qty: 2,
                rate: 12000,
                item_discount: 3000,
                bill_share: 3000,
                net: 18000,
                line_total: 18000,
                return_lines: [],
              },
            ],
          });
          ledger.push({ source_ref: "s", delta: 8000, allocations: [] });
        } else
          returns.push({
            id: "r",
            sale_id: "s",
            reason: v.reason,
            created_at: new Date().toISOString(),
            amount: 9000,
            credit_applied: 8000,
            payments: [{ amount: 1000 }],
            return_lines: [{ product_id: "p", condition: v.condition, qty: 1 }],
          });
        return route.fulfill({ json: a === "sale" ? "s" : "r" });
      }
      return route.fulfill({
        json: { products, sales, ledger, returns }[path] ?? [],
      });
    });
    const click = (t) => p.getByText(t, { exact: true }).first().click();
    const fill = (t, v) => p.getByLabel(t, { exact: true }).fill(v);
    const fit = async () =>
      expect(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    await p.goto(fixtureURL + "/billing");
    await click("+ Pump · AP-1001");
    const widths = [320, 360, 390, 768, 1280];
    const review = p.getByRole("button", { name: "Review bill", exact: true });
    for (const width of widths) {
      await p.setViewportSize({ width, height: width === 360 ? 540 : 740 });
      await fit();
      await expect(review).toBeInViewport({ ratio: 1 });
      await review.click({ trial: true });
    }
    await p.setViewportSize({ width: 320, height: 740 });
    const plus = p.getByRole("button", { name: "Increase quantity for Pump" });
    const minus = p.getByRole("button", { name: "Decrease quantity for Pump" });
    await expect(minus).toBeDisabled();
    await plus.click();
    await expect(p.getByLabel("Pieces")).toHaveValue("2");
    await minus.click();
    await expect(p.getByLabel("Pieces")).toHaveValue("1");
    await plus.click();
    await fill("Item discount (₹)", "30");
    await fill("Bill discount (₹)", "30");
    await fill("Amount received (₹)", "100");
    await fit();
    await p.reload();
    await expect(p.getByLabel("Pieces")).toHaveValue("2");
    await p.getByRole("combobox", { name: "Customer" }).selectOption("new");
    await fill("Customer or shop name", "Test shop");
    await fill("Phone", "9999999999");
    await fill("Location", "Kochi");
    await click("Review bill");
    await p.getByText(/Below cost after discounts/).waitFor();
    expect(calls.length).toBe(0);
    await click("Edit Price");
    await click("Review bill");
    await click("Continue Sale");
    await p.getByText(/Save not confirmed/).waitFor();
    await p.reload();
    await fill("Customer or shop name", "Test shop");
    await fill("Phone", "9999999999");
    await fill("Location", "Kochi");
    await click("Review bill");
    await click("Continue Sale");
    await p.getByText(/Invoice INV-1/).waitFor();
    expect(calls[0][2]).toBe(calls[1][2]);
    expect(calls[0][1]).toEqual(calls[1][1]);
    expect(calls[0][1]).toMatchObject({
      net: 18000,
      paid: 10000,
      discount: 3000,
      acceptCost: true,
    });
    await fit();
    const sheet = p.locator(".invoice-sheet");
    await expect(sheet.getByText("₹240.00", { exact: true })).toBeVisible();
    await expect(sheet.getByText("−₹30.00", { exact: true })).toHaveCount(2);
    await expect(sheet.getByText("₹180.00", { exact: true })).toBeVisible();
    await expect(sheet.getByText(/Current due/)).toContainText("₹80.00");
    for (const width of widths) {
      await p.setViewportSize({ width, height: 740 });
      await fit();
    }
    await p.setViewportSize({ width: 320, height: 740 });
    await p.emulateMedia({ media: "print" });
    await expect(p.getByText("Print / Save PDF")).toBeHidden();
    await expect(p.getByText(/Invoice INV-1/)).toBeVisible();
    await p.emulateMedia({ media: "screen" });
    await click("Return or exchange");
    await p.getByRole("combobox", { name: "Item" }).selectOption("l");
    await p.getByLabel("Condition").selectOption("damaged");
    await fill("Reason", "Damage");
    await p.getByText("Refund ₹10.00").waitFor();
    await fit();
    await click("Confirm return");
    await p.getByText(/Return recorded/).waitFor();
    expect(calls[2][1]).toMatchObject({
      condition: "damaged",
      balance: 8000,
      amount: 9000,
    });
    await p.goto(fixtureURL + "/sales-returns?manual=1");
    await p.getByRole("combobox", { name: "Item" }).selectOption("p");
    const refund = p.getByLabel(/Total refund/);
    const submit = p.getByRole("button", { name: "Confirm return" });
    await refund.fill("500");
    await fill("Reason", "   ");
    await expect(submit).toBeDisabled();
    await fill("Reason", "Manual check");
    for (const bad of ["", "-1", "3.141", "10000000001"]) {
      await refund.fill(bad);
      await expect(submit).toBeDisabled();
    }
    await refund.fill("500.25");
    await expect(submit).toBeEnabled();
    await fit();
    console.log("Mobile checkout, draft, print and return passed");
  } finally {
    await browser.close();
  }
})();
