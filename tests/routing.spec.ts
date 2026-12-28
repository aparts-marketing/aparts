import { test, expect } from "@playwright/test";

test("Add Product opens directly and survives refresh at the same URL", async ({
  page,
}) => {
  const path = "/inventory/new";
  const name = page.getByTestId("product-name-input");
  expect((await page.goto(path))?.status()).toBe(200);
  await expect(name).toBeVisible();
  expect((await page.reload())?.status()).toBe(200);
  await expect(page).toHaveURL(path);
  await expect(name).toBeVisible();
});

const allRoutes = [
  ["/", "Home", "home"],
  ["/inventory", "Inventory", "inventory"],
  ["/billing", "Billing", "billing"],
  ["/sales", "Sales", "sales"],
  ["/more", "More", "more"],
  ["/customers", "Customers", "more"],
  ["/customers/outstanding", "Outstanding", "more"],
  ["/customers/collections", "Collections", "more"],
  ["/suppliers", "Suppliers", "more"],
  ["/purchases", "Purchases", "more"],
  ["/categories", "Categories", "more"],
  ["/stock-adjustments", "Stock Adjustments", "more"],
  ["/damaged-stock", "Damaged Stock", "more"],
  ["/stock-movements", "Stock Movements", "more"],
  ["/stock-reconciliation", "Stock Reconciliation", "more"],
  ["/sales-returns", "Sales Returns", "more"],
  ["/payments", "Payments", "more"],
  ["/staff", "Staff Management", "more"],
  ["/activity-history", "Activity History", "more"],
  ["/sync", "Sync Center", "more"],
  ["/backup", "Backup & Restore", "more"],
  ["/settings", "Settings", "more"],
  ["/help", "Help & Support", "more"],
  ["/about", "About", "more"],
] as const;

test("main and secondary routes support deep linking, refresh, dynamic titles, and active highlights", async ({
  page,
}) => {
  // Each route loads twice, once by direct URL and once by refresh.
  test.setTimeout(2_000 * allRoutes.length);
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (err) => errors.push(err.message));

  await page.setViewportSize({ width: 390, height: 800 });
  const nav = page.getByRole("navigation", { name: "Primary navigation" });

  for (const [path, title, tab] of allRoutes) {
    await page.goto(path);
    await expect(page).toHaveTitle(`${title} | APARTS Marketing`);
    const tabLabel = tab[0].toUpperCase() + tab.slice(1);
    await expect(nav.getByRole("button", { name: tabLabel })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await page.reload();
    expect(new URL(page.url()).pathname).toBe(path);
    await expect(page).toHaveTitle(`${title} | APARTS Marketing`);
  }

  expect(errors).toEqual([]);
});

test("back/forward, overlay back-first, direct secondary fallback, scroll restore, and 404", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 740 });

  // Direct secondary URL without internal history falls back to /more
  await page.goto("/customers");
  await expect(page.getByTestId("customers-page")).toBeVisible();
  await page.getByRole("button", { name: "Back" }).click();
  await expect.poll(() => new URL(page.url()).pathname).toBe("/more");

  // Scroll restoration on /more -> /about -> Back
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const savedMoreY = await page.evaluate(() => Math.round(window.scrollY));
  await page
    .locator("#main-content section")
    .getByRole("button", { name: "About", exact: true })
    .click();
  await expect.poll(() => new URL(page.url()).pathname).toBe("/about");
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await page.getByRole("button", { name: "Back" }).click();
  await expect.poll(() => new URL(page.url()).pathname).toBe("/more");
  await page.waitForTimeout(100);
  const restoredMoreY = await page.evaluate(() => Math.round(window.scrollY));
  expect(Math.abs(restoredMoreY - savedMoreY)).toBeLessThan(10);

  // Overlay closes first on browser/Android Back without leaving current route
  const nav = page.getByRole("navigation", { name: "Primary navigation" });
  await nav.getByRole("button", { name: "Sales" }).click();
  await expect.poll(() => new URL(page.url()).pathname).toBe("/sales");
  await page.getByRole("button", { name: "Search products or SKU" }).click();
  await expect(
    page.getByRole("dialog", { name: "Global product search" }),
  ).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(new URL(page.url()).pathname).toBe("/sales");

  // Browser back & forward follow actual history
  await page.goBack();
  await expect.poll(() => new URL(page.url()).pathname).toBe("/more");
  await page.goForward();
  await expect.poll(() => new URL(page.url()).pathname).toBe("/sales");

  // Unknown route shows branded 404 with Go to Home button
  await page.goto("/some/unknown-page");
  await expect(page.getByTestId("not-found-heading")).toHaveText(
    "Page not found",
  );
  await expect(page).toHaveTitle("Page not found | APARTS Marketing");
  await page.getByRole("button", { name: "Go to Home", exact: true }).click();
  await expect.poll(() => new URL(page.url()).pathname).toBe("/");
});
