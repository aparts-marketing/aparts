import { test, expect } from "@playwright/test";

const expectedSections = [
  "Business",
  "Inventory Management",
  "Transactions",
  "Management",
  "System",
  "Support",
] as const;

const expectedItems = [
  "Customers",
  "Suppliers",
  "Purchases",
  "Categories",
  "Stock Adjustments",
  "Damaged Stock",
  "Sales Returns",
  "Payments",
  "Staff Management",
  "Activity History",
  "Sync Center",
  "Backup & Restore",
  "Settings",
  "Help & Support",
  "About",
] as const;

test("More menu renders all sections/items, preserves scroll on Back, and fits above bottom nav", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (err) => errors.push(err.message));

  await page.setViewportSize({ width: 390, height: 740 });
  await page.goto("/layout.html");

  const nav = page.getByRole("navigation", { name: "Primary navigation" });
  await nav.getByRole("button", { name: "More" }).click();
  await expect(nav.getByRole("button", { name: "More" })).toHaveAttribute(
    "aria-current",
    "page",
  );

  // Verify section order
  const headings = await page
    .locator("#main-content section > h2")
    .allTextContents();
  expect(headings.map((h) => h.trim())).toEqual([...expectedSections]);

  // Verify footer text & bottom clearance
  await expect(page.locator("#main-content footer")).toContainText(
    "APARTS Marketing",
  );
  await expect(page.locator("#main-content footer")).toContainText(
    "Version 0.1.0",
  );

  // Verify every menu item opens its placeholder and Back returns cleanly
  for (const label of expectedItems) {
    await page
      .locator("#main-content section")
      .getByRole("button", { name: label, exact: true })
      .click();
    await expect(page.getByTestId("placeholder-title")).toHaveText(label);
    await expect(page.getByText("Coming soon", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Back" }).click();
    await expect(page.locator("#main-content section > h2").first()).toHaveText(
      "Business",
    );
  }

  // Verify scroll restoration when opening a bottom item ("About")
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const savedY = await page.evaluate(() => window.scrollY);
  expect(savedY).toBeGreaterThan(200);
  await page
    .locator("#main-content section")
    .getByRole("button", { name: "About", exact: true })
    .click();
  await expect(page.getByTestId("placeholder-title")).toHaveText("About");
  await page.getByRole("button", { name: "Back" }).click();
  await page.waitForTimeout(100);
  const restoredY = await page.evaluate(() => window.scrollY);
  expect(Math.abs(restoredY - savedY)).toBeLessThan(10);

  // Footer sits cleanly above bottom navigation bar
  const clearance = await page.evaluate(() => {
    const footer = document.querySelector("#main-content footer")!;
    const bar = document.querySelector('[data-slot="bottom-navigation"]')!;
    return Math.round(
      bar.getBoundingClientRect().top - footer.getBoundingClientRect().bottom,
    );
  });
  expect(clearance).toBeGreaterThanOrEqual(16);

  // Responsive overflow check across mobile and tablet widths
  for (const width of [320, 360, 390, 430, 768]) {
    await page.setViewportSize({ width, height: 800 });
    const scrollWidth = await page.evaluate(
      () => document.documentElement.scrollWidth,
    );
    expect(scrollWidth, `overflow at ${width}px`).toBeLessThanOrEqual(width);
  }

  expect(errors).toEqual([]);
});
