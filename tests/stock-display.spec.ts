import { expect, test } from "@playwright/test";

test.describe("Phase 05.6 Stock Status & Quantity Display", () => {
  test("opens read-only Stock Information sheet independently from List, Grid, and Details without navigating", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/inventory");

    // Counted stock badge (AP-1001: 24 pcs, limit 5) has >=44px touch target
    const burnerBadge = page.getByTestId("stock-badge-AP-1001");
    const box = await burnerBadge.boundingBox();
    expect(box?.height).toBeGreaterThanOrEqual(44);

    // Tapping badge opens Stock Information sheet WITHOUT navigating to details
    await burnerBadge.click();
    await expect(page).toHaveURL(/\/inventory$/);
    const sheet = page.getByTestId("stock-information-sheet");
    await expect(sheet).toBeVisible();
    await expect(sheet).toContainText("Counted");
    await expect(page.getByTestId("stock-sheet-available")).toHaveText(
      "24 pcs",
    );
    await expect(page.getByTestId("stock-sheet-threshold")).toHaveText("5 pcs");
    await expect(page.getByTestId("stock-sheet-status")).toHaveText("In Stock");
    // Read-only — no editing or purchase costs
    expect(await sheet.innerText()).not.toMatch(
      /cost|profit|save|adjust|edit|₹/i,
    );

    // Android / browser Back closes only the sheet
    await page.goBack();
    await expect(sheet).toBeHidden();
    await expect(page).toHaveURL(/\/inventory$/);

    // Manual stock badge (AP-1008: Medium) — NO quantity or low stock limit rows!
    await page.getByTestId("stock-badge-AP-1008").click();
    await expect(sheet).toBeVisible();
    await expect(sheet).toContainText("Manual");
    await expect(sheet).toContainText("Medium");
    await expect(sheet).toContainText("Moderate stock available");
    await expect(page.getByTestId("stock-sheet-available")).toHaveCount(0);
    await expect(page.getByTestId("stock-sheet-threshold")).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();

    // Unconfigured stock badge (AP-1015) shows exact message
    await page.getByTestId("stock-badge-AP-1015").click();
    await expect(page.getByTestId("stock-unconfigured-message")).toHaveText(
      "Opening stock has not been set.",
    );
    await page.getByRole("button", { name: "Close Stock Information" }).click();
    await expect(sheet).toBeHidden();

    // Works identically in Grid View
    await page.getByTestId("view-mode-grid").click();
    await page.getByTestId("stock-badge-AP-1002").click();
    await expect(page.getByTestId("stock-sheet-available")).toHaveText("2 pcs");
    await expect(page.getByTestId("stock-sheet-threshold")).toHaveText("5 pcs");
    await expect(page.getByTestId("stock-sheet-status")).toHaveText(
      "Low Stock",
    );
    await page.keyboard.press("Escape");

    // Works identically on Product Details placeholder
    await page.goto("/inventory/AP-1012");
    await page.getByTestId("stock-badge-AP-1012").click();
    await expect(sheet).toBeVisible();
    await expect(sheet).toContainText("Very Low");
    await page.keyboard.press("Escape");
  });

  test("stays consistent with Home Low Stock Alerts and all 4 price visibility modes without overflow", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    // Home Screen shows matching labels (Out of Stock, Very Low, 1 pc left)
    await page.goto("/");
    const homeRows = page.getByTestId("low-stock-card").locator("button");
    await expect(homeRows.nth(0)).toContainText("Out of Stock");
    await expect(homeRows.nth(2)).toContainText("Very Low");
    await expect(homeRows.nth(3)).toContainText("1 pc left");

    // Verify all 4 price modes keep stock badges visible and overflow-free across 320px/1440px
    for (const width of [320, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto("/inventory");
      for (const mode of ["retail", "wholesale", "both", "hidden"]) {
        await page.getByTestId("price-display-selector").click();
        await page.getByTestId(`price-mode-option-${mode}`).click();
        await expect(page.getByTestId("stock-badge-AP-1001")).toContainText(
          "24 pcs",
        );
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        );
        expect(
          overflow,
          `overflow at ${width}px in mode=${mode}`,
        ).toBeLessThanOrEqual(0);
      }
    }
  });
});
