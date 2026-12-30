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
    const basic = {
      id: "shop",
      name: "Test shop",
      location: "Kochi",
      phone: "9999999999",
      archived: false,
      balance: 350000,
    };
    const detail = {
      ...basic,
      version: 1,
      today: "2026-12-31",
      history: [],
      invoices: [],
      entries: [
        {
          id: "old",
          effective_date: "2026-10-01",
          kind: "customer_opening",
          delta: 50000,
          running: 50000,
          remaining: 50000,
        },
        {
          id: "a",
          effective_date: "2026-11-01",
          kind: "sale",
          delta: 100000,
          running: 150000,
          remaining: 100000,
          number: "INV-1",
          source_ref: "one",
        },
        {
          id: "b",
          effective_date: "2026-12-01",
          kind: "sale",
          delta: 200000,
          running: 350000,
          remaining: 200000,
          number: "INV-2",
          source_ref: "two",
        },
      ],
    };
    const receipts = [];
    await p.route("https://demo.supabase.co/**", (route) => {
      const req = route.request(),
        path = new URL(req.url()).pathname.split("/").pop();
      if (path === "profiles")
        return route.fulfill({
          json: [
            { id: "abc", role: "owner", active: true, display_name: "Owner" },
          ],
        });
      if (path === "cloud_customer_book") {
        const args = req.postDataJSON();
        return route.fulfill({
          json: args.p_account
            ? detail
            : args.p_collections
              ? receipts
              : [basic],
        });
      }
      if (path === "post_cloud_customer") {
        const args = req.postDataJSON();
        calls.push(args);
        const entry = {
          id: "paid",
          kind: "customer_receipt",
          effective_date: "2026-12-30",
          method: "upi",
          delta: -120000,
          running: 230000,
          remaining: 0,
          splits: [
            { label: "Opening balance", amount: 50000 },
            { label: "INV-1", amount: 70000 },
          ],
        };
        receipts.push({
          ...entry,
          name: basic.name,
          account_id: basic.id,
          amount: 120000,
        });
        detail.entries.push(entry);
        detail.entries[0].remaining = 0;
        detail.entries[1].remaining = 30000;
        basic.balance = 230000;
        detail.version++;
        return route.fulfill({ json: "shop" });
      }
      return route.fulfill({ json: [] });
    });
    const click = (t) => p.getByText(t, { exact: true }).first().click();
    const fit = async () =>
      expect(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    await p.goto(fixtureURL + "/customers/outstanding");
    await click("Test shop");
    const pay = p.getByLabel("Amount received (₹)");
    await pay.fill("1200");
    await p.getByText("Remaining due · ₹2,300.00").waitFor();
    await fit();
    await p.getByRole("combobox", { name: "Method" }).selectOption("upi");
    await p.getByLabel("UPI reference (optional)").fill("UTR01");
    await click("Record payment");
    await p.getByText(/Payment recorded/).waitFor();
    expect(calls[0].p_values).toMatchObject({
      amount: 120000,
      method: "upi",
      upi_ref: "UTR01",
      splits: [
        { id: "old", amount: 50000 },
        { id: "a", amount: 70000 },
      ],
    });
    await p.getByLabel("From", { exact: true }).fill("2026-11-01");
    await p.getByText("Opening ₹500.00 · Closing ₹2,300.00").waitFor();
    await p.getByRole("button", { name: "Hide amounts" }).click();
    await expect(p.getByText(/₹/)).toHaveCount(0);
    await p.getByRole("button", { name: "Show amounts" }).click();
    await click("Collections");
    await p.getByText("1 receipt").waitFor();
    await fit();
    await p.goto(fixtureURL + "/customers?account=shop&invoice=one");
    await expect(p.getByRole("combobox", { name: "Apply to" })).toHaveValue(
      "a",
    );
    await pay.fill("301");
    await expect(
      p.getByRole("button", { name: "Record payment" }),
    ).toBeDisabled();
    console.log(
      "Customer collection, privacy, invoice targeting and mobile layout passed",
    );
  } finally {
    await browser.close();
  }
})();
