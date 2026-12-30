import { fixtureURL } from "./fixture-url.mjs";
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
    name: i === 1 ? "LongProductName".repeat(10) : "Part " + (1000 + i),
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
  const started = performance.now();
  await p.goto(fixtureURL + "/inventory");
  await p.getByText("2000 products", { exact: true }).waitFor();
  const cards = p.locator("li button h3");
  console.log(
    "Initial cards",
    await cards.count(),
    "nodes",
    await p.locator("*").count(),
  );
  await expect(cards).toHaveCount(48);
  await expect(cards.filter({ hasText: "LongProductName" })).toBeVisible();
  expect(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBe(true);
  console.log(
    "Navigation to 48 cards (ms)",
    Math.round(performance.now() - started),
  );
  await p.getByRole("button", { name: /Show more products/ }).click();
  await expect(cards).toHaveCount(96);
  const search = p.getByLabel("Search cloud inventory");
  const filterButtons = p
    .getByRole("group", { name: "Stock filter" })
    .getByRole("button");
  expect((await search.boundingBox()).y).toBeGreaterThanOrEqual(60);
  expect((await search.boundingBox()).y).toBeLessThan(90);
  await search.fill("Fan");
  await expect(filterButtons.first()).toBeInViewport();
  await expect(p.getByRole("link", { name: "Manage stock" })).toHaveAttribute(
    "href",
    "/stock-adjustments",
  );
  const searching = performance.now();
  await search.fill("AP-2999");
  await expect(cards).toHaveText("Part 2999");
  console.log(
    "SKU to matching card (ms)",
    Math.round(performance.now() - searching),
  );
  await search.fill("");
  await p.getByRole("button", { name: "Low stock", exact: true }).click();
  await expect(cards).toHaveCount(2);
  await p.getByRole("button", { name: "Negative", exact: true }).click();
  await expect(cards).toHaveText("Part 1000");
  for (const width of [320, 360, 390, 768, 1440]) {
    await p.setViewportSize({ width, height: 760 });
    const boxes = await filterButtons.evaluateAll((els) =>
      els.map((e) => e.getBoundingClientRect().toJSON()),
    );
    expect(boxes.length).toBe(5);
    expect(
      boxes.every((b) => b.y === boxes[0].y && b.height >= 44 && b.width >= 44),
    ).toBe(true);
    await p.getByLabel("Grid view").click();
    await expect(cards).toHaveText("Part 1000");
    expect(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await p.getByLabel("List view").click();
    expect(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  await p.setViewportSize({ width: 320, height: 740 });
  await p.getByLabel("Filters and display").click();
  await p.getByLabel("Show prices").selectOption("hidden");
  await p.getByRole("button", { name: /Show results/ }).click();
  await expect(
    p.locator("li button").getByText("retail", { exact: true }),
  ).toHaveCount(0);
  await p.getByRole("button", { name: "All", exact: true }).click();
  await expect(cards).toHaveCount(48);
  await p.getByLabel("Grid view").click();
  await p.reload();
  await p.getByLabel("List view").waitFor();
  await expect(cards).toHaveCount(48);
  await expect(
    p.locator("li button").getByText("retail", { exact: true }),
  ).toHaveCount(0);
  console.log("Inventory scale, search, stock filters and widths passed");
} finally {
  await browser.close();
}
