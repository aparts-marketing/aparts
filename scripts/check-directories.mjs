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
    const contacts = [
      "Coastal Appliances",
      "Metro Spares",
      "Sunrise Electricals",
    ].map((name, i) => ({
      id: String(i),
      name,
      location: ["Kochi", "Thrissur", "Kozhikode"][i],
      phone: i === 2 ? null : "00000 0000" + i,
      archived: false,
      balance: [350000, 0, 85000][i],
    }));
    const accounts = contacts.map((parties, i) => ({
      id: parties.id,
      parties,
      kind: i === 1 ? "carrier" : "supplier",
    }));
    const fixtures = {
      profiles: [
        { id: "abc", role: "owner", active: true, display_name: "Shop Owner" },
      ],
      cloud_customer_book: [
        ...contacts,
        {
          ...contacts[0],
          name: "Old account",
          id: "old",
          archived: true,
          balance: 1000,
        },
      ],
      accounts,
      ledger: [
        { account_id: "0", delta: 250000, allocations: [{ amount: 50000 }] },
        { account_id: "1", delta: 40000, allocations: [] },
        { account_id: "0", delta: 15000, allocations: [] },
      ],
    };
    await p.route("https://demo.supabase.co/**", (r) =>
      r.fulfill({
        json:
          fixtures[new URL(r.request().url()).pathname.split("/").pop()] ?? [],
      }),
    );
    const btn = (name) => p.getByRole("button", { name, exact: true });
    const shown = (text) =>
      p.getByText(text, { exact: true }).first().waitFor();
    for (const path of ["customers", "suppliers"]) {
      const customer = path === "customers";
      await p.goto(fixtureURL + "/" + path);
      await shown(customer ? "₹4,350.00" : "₹2,550.00");
      for (const width of [320, 360, 390, 768, 1280]) {
        await p.setViewportSize({ width, height: 844 });
        expect(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
        if (width === 390 && process.env.SAVE_SHOTS)
          await p.screenshot({ path: "/tmp/" + path + "43.png" });
      }
      await p.setViewportSize({ width: 320, height: 740 });
      const search = p.getByRole("searchbox");
      await search.fill("00000-00001");
      await shown("Metro Spares");
      await shown(customer ? "₹0.00" : "₹400.00");
      await expect(p.getByText("Coastal Appliances")).toHaveCount(0);
      await search.fill("");
      await btn(customer ? "Archived" : "Carriers").click();
      await shown(customer ? "Old account" : "Metro Spares");
      await shown(customer ? "₹10.00" : "₹400.00");
      await btn(customer ? "Active" : "Suppliers").click();
      await shown(customer ? "₹4,350.00" : "₹2,150.00");
      await btn("Hide amounts").click();
      await expect(p.getByText(/₹/)).toHaveCount(0);
      await p.reload();
      await shown("Coastal Appliances");
      await expect(p.getByText(/₹/)).toHaveCount(0);
      await btn("Show amounts").click();
    }
    console.log(
      "Directory widths, phone search, filtered balances, archive and privacy passed",
    );
  } finally {
    await browser.close();
  }
})();
