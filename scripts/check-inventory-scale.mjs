import { chromium, expect } from "@playwright/test";
import { existsSync } from "node:fs";
const browser = await chromium.launch({
  executablePath: existsSync("/usr/bin/chromium")
    ? "/usr/bin/chromium"
    : undefined,
});
try {
  const p = await browser.newPage({ viewport: { width: 320, height: 740 } });
  const products = Array.from({ length: 2000 }, (_, i) => ({
    id: String(i),
    sku: "AP-" + (1000 + i),
    name: "Part " + (1000 + i),
    photos: [],
    category_id: "c",
    retail: null,
    wholesale: null,
    inventory: { mode: "counted", qty: i === 0 ? -1 : i, low_limit: 2 },
  }));
  await p.addInitScript(() =>
    localStorage.setItem(
      "sb-demo-auth-token",
      JSON.stringify({
        access_token: "fake",
        refresh_token: "fake",
        expires_at: Date.now() / 1000 + 3600,
        user: { id: "abc" },
      }),
    ),
  );
  await p.route("https://demo.supabase.co/**", (r) => {
    const url = new URL(r.request().url()),
      offset = Number(url.searchParams.get("offset"));
    return r.fulfill({
      json:
        {
          profiles: [
            { id: "abc", display_name: "Owner", role: "owner", active: true },
          ],
          categories: [{ id: "c", name: "Fan" }],
          products: products.slice(offset, offset + 200),
        }[url.pathname.split("/").pop()] ?? [],
    });
  });
  p.setDefaultTimeout(60000);
  await p.goto("http://127.0.0.1:5197/inventory");
  await p.getByText("2000 products", { exact: true }).waitFor();
  const cards = p.locator("li button h3");
  console.log(
    "Initial cards",
    await cards.count(),
    "nodes",
    await p.locator("*").count(),
  );
  await expect(cards).toHaveCount(48);
  await p.getByRole("button", { name: /Show more products/ }).click();
  await expect(cards).toHaveCount(96);
  const search = p.getByLabel("Search cloud inventory");
  await search.fill("Fan");
  await search.fill("AP-2999");
  await expect(cards).toHaveText("Part 2999");
  await search.fill("");
  await p.getByRole("button", { name: "Low stock", exact: true }).click();
  await expect(cards).toHaveCount(2);
  await p.getByRole("button", { name: "Negative", exact: true }).click();
  await expect(cards).toHaveText("Part 1000");
  for (const width of [320, 390, 1440]) {
    await p.setViewportSize({ width, height: 760 });
    expect(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  console.log("Inventory scale, search, stock filters and widths passed");
} finally {
  await browser.close();
}
