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
    p.setDefaultTimeout(45000);
    let role = "owner";
    const stock = { products: 10, low: 2, negative: 1, unknown: 0, damaged: 3 };
    const report = {
      stock,
      sales: {
        bills: 3,
        gross: 60000,
        net: 54000,
        reversals: 2000,
        returns: 4000,
        profit: null,
        estimated: false,
        daily: [
          { day: "2026-12-02", net: 56000 },
          { day: "2026-12-01", net: -2000 },
        ],
      },
      payments: {
        checkout: 40000,
        collections: 22000,
        refunds: 2000,
        reversed: 2000,
        supplier: 12000,
        carrier: 2000,
        cash: 30000,
        upi: 14000,
      },
      purchases: { bills: 1, goods: 10000, freight: 2000, received: 5 },
      balances: { customer: 50000, supplier: 0, carrier: 0 },
    };
    await p.route("https://demo.supabase.co/**", (route) => {
      const req = route.request(),
        path = new URL(req.url()).pathname.split("/").pop();
      if (path === "profiles")
        return route.fulfill({
          json: [{ id: "abc", role, active: true, display_name: "Owner" }],
        });
      if (path === "cloud_report" || path === "cloud_events") {
        const args = req.postDataJSON();
        calls.push({ role, path, args });
        if (path === "cloud_report")
          return route.fulfill({ json: role === "owner" ? report : { stock } });
        return route.fulfill({
          json: Array.from({ length: args.p_before ? 1 : 31 }, (_, i) => ({
            id: "cmd-" + (args.p_before ? 31 : i),
            at: new Date().toISOString(),
            operation: "sale.revise",
            invoice: "INV-" + (args.p_before ? 31 : i),
            sale_id: "s",
            actor: "Owner",
            value: 12000,
            payments: [
              { method: "upi", direction: "in", amount: 12000 },
              { method: "cash", direction: "out", amount: 14000 },
            ],
          })),
        });
      }
      return route.fulfill({ json: [] });
    });
    const click = (t) =>
      p.locator("#main-content").getByText(t, { exact: true }).first().click();
    const fit = async () =>
      expect(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    await p.goto(fixtureURL + "/");
    await p.getByText("₹540.00", { exact: true }).waitFor();
    const actions = p.getByTestId("quick-actions-grid").getByRole("button");
    await expect(actions).toHaveCount(4);
    for (const width of [320, 360, 390, 768]) {
      await p.setViewportSize({ width, height: 740 });
      await fit();
      for (const action of await actions.all()) {
        const box = await action.boundingBox();
        expect(box.height).toBeGreaterThanOrEqual(44);
        expect(
          await action.evaluate((el) => el.scrollWidth <= el.clientWidth),
        ).toBe(true);
      }
      const reports = p.getByRole("link", { name: "Reports →" });
      const box = await reports.boundingBox();
      const nav = await p
        .getByRole("navigation", { name: "Primary navigation" })
        .boundingBox();
      expect(box.y + box.height).toBeLessThanOrEqual(nav.y);
    }
    await p.setViewportSize({ width: 320, height: 740 });
    await p.getByRole("button", { name: "Hide amounts" }).click();
    await expect(p.getByText(/₹/)).toHaveCount(0);
    await click("Reports →");
    await p.getByText("Gross profit", { exact: true }).waitFor();
    await expect(p.getByText(/₹/)).toHaveCount(0);
    await p.getByRole("button", { name: "Show amounts" }).click();
    const period = p.getByLabel("Period", { exact: true });
    await click("This Month");
    await expect(period).toHaveValue("this_month");
    await period.selectOption("custom");
    await p.locator("input[type=date]").first().fill("");
    await p.getByText("Choose a valid date range.").waitFor();
    await fit();
    await click("Last 7 Days");
    await expect(period).toHaveValue("last_7_days");
    await p.getByText("Net sales by day").waitFor();
    const range = calls.filter((c) => c.path === "cloud_report").at(-1).args;
    expect(Date.parse(range.p_end) - Date.parse(range.p_start)).toBe(
      6 * 86400000,
    );
    await fit();
    for (const width of [360, 768, 390]) {
      await p.setViewportSize({ width, height: 844 });
      await fit();
    }
    if (process.env.SAVE_SHOTS)
      await p.screenshot({ path: "/tmp/reports44.png" });
    await p.setViewportSize({ width: 320, height: 740 });
    await click("Transactions");
    await click("Load older records");
    await p.getByText(/INV-31/).waitFor();
    await expect(p.getByText(/Paid out · CASH/)).toHaveCount(31);
    await fit();
    await click("Activity");
    await p.getByText("Ref cmd-0", { exact: true }).waitFor();
    await expect(p.getByText(/₹/)).toHaveCount(0);
    role = "admin";
    await p.goto(fixtureURL + "/");
    await p.getByText("Damaged pieces").waitFor();
    await expect(actions).toHaveCount(1);
    await expect(actions).toHaveAccessibleName(/Add Product/);
    await fit();
    await expect(p.getByText(/₹/)).toHaveCount(0);
    expect(
      calls.filter((c) => c.role === "admin" && c.path === "cloud_events"),
    ).toHaveLength(0);
    console.log(
      "Cloud overview, privacy, range, activity, paging and staff checks passed",
    );
  } finally {
    await browser.close();
  }
})();
