import { expect, test } from "@playwright/test";

const VIEWPORTS = [
  { width: 320, height: 740 },
  { width: 360, height: 800 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
  { width: 768, height: 1024 },
  { width: 1440, height: 900 },
];

test.describe("Phase 04.4 Low Stock Alerts", () => {
  test("shows total count (8), caps Home list to 4 prioritized rows, and supports product detail & View all navigation", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");

    await expect(page.getByTestId("low-stock-count-badge")).toHaveText("(8)");
    const rows = page.getByTestId("low-stock-card").locator("button");
    await expect(rows).toHaveCount(4);

    // Priority order check: Out of Stock -> Out of Stock -> Very Low -> 1 pc left
    await expect(rows.nth(0)).toContainText("Out of Stock");
    await expect(rows.nth(1)).toContainText("Out of Stock");
    await expect(rows.nth(2)).toContainText("Very Low");
    await expect(rows.nth(3)).toContainText("1 pc left");

    // Tap product row -> opens /inventory/:sku placeholder
    await rows.nth(1).click();
    await expect(page).toHaveURL(/\/inventory\/AP-1004$/);
    await expect(page.getByTestId("product-detail-title")).toHaveText(
      "Refrigerator Compressor",
    );
    await page.getByRole("button", { name: "Back" }).click();
    await expect(page).toHaveURL(/\/$/);

    // Tap View all -> opens /inventory?filter=stock-alerts with all 8 items
    await page.getByTestId("low-stock-view-all").click();
    await expect(page).toHaveURL(/\/inventory\?filter=stock-alerts$/);
    await expect(page.getByText("Filter: Stock Alerts (8)")).toBeVisible();
    await expect(
      page.getByTestId("inventory-page").locator("[data-product-sku]"),
    ).toHaveCount(8);
  });

  test("avoids horizontal overflow and badge overlap across all 6 viewports", async ({
    page,
  }) => {
    for (const vp of VIEWPORTS) {
      await page.setViewportSize(vp);
      await page.goto("/");

      const audit = await page.evaluate(() => {
        const overflow =
          document.documentElement.scrollWidth - window.innerWidth;
        const rows = Array.from(
          document.querySelectorAll("[data-testid='low-stock-card'] button"),
        ).map((row) => {
          const textBox = row.children[1]?.getBoundingClientRect();
          const badgeBox = row.children[2]?.getBoundingClientRect();
          const overlaps =
            textBox && badgeBox ? textBox.right > badgeBox.left + 1 : false;
          return { overlaps };
        });
        return { overflow, rows };
      });

      expect(audit.overflow, `overflow at ${vp.width}px`).toBeLessThanOrEqual(
        0,
      );
      for (const r of audit.rows) {
        expect(r.overlaps, `row badge overlap at ${vp.width}px`).toBe(false);
      }
    }
  });
});
