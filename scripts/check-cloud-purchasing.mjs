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
    const accounts = [],
      purchases = [],
      ledger = [];
    const products = [
      {
        id: "fan",
        name: "Ceiling fan",
        sku: "AP-1001",
        inventory: { mode: "counted", qty: 0, version: 1 },
      },
    ];
    await p.route("https://demo.supabase.co/**", (route) => {
      const req = route.request(),
        path = new URL(req.url()).pathname.split("/").pop();
      if (path === "profiles")
        return route.fulfill({
          json: [
            { id: "abc", role: "owner", active: true, display_name: "Owner" },
          ],
        });
      if (path === "post_cloud_purchase") {
        const { p_action: a, p_values: v } = req.postDataJSON();
        calls.push([a, v]);
        if (a === "supplier") accounts.push({ id: "s", kind: a, parties: v });
        if (a === "bill") {
          purchases.push({
            id: "b",
            bill_date: v.date,
            bill_ref: v.ref,
            supplier_id: v.supplier,
            items_total: 65000,
            status: "pending",
            freight: [],
            purchase_lines: [
              {
                id: "l",
                product_id: "fan",
                billed_qty: 10,
                unit_cost: 6500,
                freight_share: 0,
                receipts: [],
              },
            ],
          });
          ledger.push({
            id: "d",
            account_id: "s",
            source_ref: "b",
            delta: 65000,
            allocations: [],
          });
        }
        if (a === "receive")
          purchases[0].purchase_lines[0].receipts.push({
            qty: v.qty,
            received_at: new Date().toISOString(),
          });
        if (a === "pay")
          ledger[0].allocations.push({
            amount: v.amount,
            created_at: new Date().toISOString(),
          });
        return route.fulfill({ json: "b" });
      }
      return route.fulfill({
        json: { accounts, purchases, ledger, products }[path] ?? [],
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
    await p.goto(fixtureURL + "/suppliers");
    await click("+ Add supplier or carrier");
    await fill("Name", "Test supplier");
    await fill("Phone", "9876543210");
    await fill("Location", "Kochi");
    await fit();
    await click("Save contact");
    await click("New purchase");
    await fill("Bill number", "A-1");
    await p.locator("select").nth(1).selectOption("fan");
    await fill("Pieces", "10");
    await fill("Unit cost (₹)", "65.00");
    await fit();
    await click("Post bill");
    await fill("Pieces received now", "6");
    await fit();
    await click("Receive goods");
    await p.getByText("6 received · 4 pending").waitFor();
    await fill("Pay now (₹)", "200.50");
    await click("Record payment");
    await p.getByText(/Balance .*449.50/).waitFor();
    expect(calls.map((c) => c[0])).toEqual([
      "supplier",
      "bill",
      "receive",
      "pay",
    ]);
    expect(calls[1][1].lines[0].cost).toBe(6500);
    expect(calls[1][1].payee).toBeNull();
    expect(calls[2][1]).toMatchObject({ received: 0, qty: 6, version: 1 });
    expect(calls[3][1].amount).toBe(20050);
    await p.getByRole("button", { name: "Hide amounts" }).click();
    await expect(p.getByText(/449.50/)).toHaveCount(0);
    console.log("Cloud purchasing mobile checks passed");
  } finally {
    await browser.close();
  }
})();
