import { test, expect } from "@playwright/test";

const desktopWidths = [1024, 1280, 1366, 1440, 1920] as const;

test("desktop sidebar supports collapse, persistence, tooltips, independent scrolling, and deduped header", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (err) => errors.push(err.message));

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/layout.html");

  const sidebar = page.locator('aside[aria-label="Sidebar"]');
  const bottomNav = page.locator('[data-slot="bottom-navigation"]');
  const header = page.locator("header");

  // Expanded at all desktop widths, bottom nav hidden, no duplicate logo/profile
  for (const width of desktopWidths) {
    await page.setViewportSize({ width, height: 900 });
    await expect(sidebar).toBeVisible();
    await expect(bottomNav).toBeHidden();
    const scrollWidth = await page.evaluate(
      () => document.documentElement.scrollWidth,
    );
    expect(scrollWidth, `overflow at ${width}px`).toBeLessThanOrEqual(width);

    const headerAudit = await page.evaluate(() => ({
      logoVisible: [
        ...document.querySelectorAll(
          'header svg[aria-label="APARTS Marketing"]',
        ),
      ].some((s) => s.getBoundingClientRect().width > 0),
      profileVisible: [
        ...document.querySelectorAll(
          'header button[aria-label="Open owner profile"]',
        ),
      ].some((b) => b.getBoundingClientRect().width > 0),
    }));
    expect(headerAudit.logoVisible).toBe(false);
    expect(headerAudit.profileVisible).toBe(false);
  }

  // Group expand/collapse & auto-expand active group
  const systemBtn = sidebar.getByRole("button", { name: "System" });
  await expect(systemBtn).toHaveAttribute("aria-expanded", "false");
  await systemBtn.click();
  await expect(systemBtn).toHaveAttribute("aria-expanded", "true");
  await sidebar.getByRole("button", { name: "Sync Center" }).click();
  await expect(page.getByTestId("placeholder-title")).toHaveText("Sync Center");

  // Collapse sidebar, verify 72px width, tooltip on focus/hover, and localStorage persistence
  await sidebar.getByRole("button", { name: "Collapse sidebar" }).click();
  await page.waitForTimeout(200);
  await expect(sidebar).toHaveAttribute("data-collapsed", "true");
  const collapsedW = Math.round((await sidebar.boundingBox())!.width);
  expect(collapsedW).toBeLessThanOrEqual(74);

  // Focus tooltip appears outside the 72px rail (unclipped)
  const billingBtn = sidebar.getByRole("button", { name: "Billing" });
  await billingBtn.focus();
  const tooltip = page.getByRole("tooltip");
  await expect(tooltip).toHaveText("Billing");
  const tipBox = (await tooltip.boundingBox())!;
  expect(tipBox.x).toBeGreaterThanOrEqual(collapsedW);

  // Reload remembers collapsed state
  await page.reload();
  await expect(sidebar).toHaveAttribute("data-collapsed", "true");

  // Expand again & verify header still has Search + Sync
  await sidebar.getByRole("button", { name: "Expand sidebar" }).click();
  await page.waitForTimeout(200);
  await expect(sidebar).toHaveAttribute("data-collapsed", "false");
  await expect(
    header.getByRole("button", { name: "Search products or SKU" }),
  ).toBeVisible();
  await expect(
    header.getByRole("button", { name: /^Sync status:/ }),
  ).toBeVisible();

  // Short viewport height independent scroll check
  await page.setViewportSize({ width: 1280, height: 600 });
  const navScroll = await sidebar
    .locator("div.overflow-y-auto")
    .evaluate((el) => el.scrollHeight > el.clientHeight);
  expect(navScroll).toBe(true);

  // Below 1024px sidebar hides and bottom nav shows
  await page.setViewportSize({ width: 390, height: 800 });
  await expect(sidebar).toBeHidden();
  await expect(bottomNav).toBeVisible();

  expect(errors).toEqual([]);
});
