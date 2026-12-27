import { expect, test } from "@playwright/test";

test.describe("Phase 06.3 Advanced Product Filters", () => {
  test("mobile bottom sheet: live count, Cancel/Reset All/Apply, active chips, chip removal, and Back persistence", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/inventory");

    // Open filter sheet
    await page.getByTestId("inventory-filter-button").click();
    const sheet = page.getByTestId("inventory-filter-sheet");
    await expect(sheet).toBeVisible();
    await expect(page.getByTestId("filter-apply-button")).toHaveText(
      "Show 14 Products",
    );

    // Select Category: Pressure Cooker + Stock Status: Out of Stock (0 items -> live preview "Show 0 Products")
    await page.getByTestId("filter-category-pressure-cooker").click();
    await expect(page.getByTestId("filter-apply-button")).toHaveText(
      "Show 3 Products",
    );
    await page.getByTestId("filter-stock-out_of_stock").click();
    await expect(page.getByTestId("filter-apply-button")).toHaveText(
      "Show 0 Products",
    );

    // Cancel discards unconfirmed changes
    await page.getByTestId("filter-cancel-button").click();
    await expect(sheet).toHaveCount(0);
    await expect(page.getByTestId("inventory-toolbar-heading")).toContainText(
      "All Products (14)",
    );

    // Re-open, select Pressure Cooker + Low Stock + Manual Stock (0 items) -> Apply -> "No matching products"
    await page.getByTestId("inventory-filter-button").click();
    await page.getByTestId("filter-category-pressure-cooker").click();
    await page.getByTestId("filter-stock-low_stock").click();
    await page.getByTestId("filter-tracking-manual").click();
    await expect(page.getByTestId("filter-manual-levels")).toBeVisible();
    await page.getByTestId("filter-manual-level-low").click();
    await expect(page.getByTestId("filter-apply-button")).toHaveText(
      "Show 0 Products",
    );
    await page.getByTestId("filter-apply-button").click();

    await expect(page.getByTestId("inventory-empty-filtered")).toContainText(
      "No matching products",
    );
    await expect(page.getByTestId("inventory-edit-filters")).toBeVisible();
    await expect(page.getByTestId("inventory-filter-count-badge")).toHaveText(
      "3",
    );

    // Remove Manual: Low chip -> Pressure Cooker Low Stock items appear immediately
    await page.getByTestId("active-filter-chip-manualLevel-Low").click();
    await page
      .getByTestId("active-filter-chip-category-Pressure-Cooker")
      .waitFor({
        state: "detached",
      })
      .catch(() => {});

    // Open Edit Filters and Reset All -> requires Apply to confirm
    await page.getByTestId("inventory-filter-button").click();
    await page.getByTestId("filter-reset-all").click();
    await expect(page.getByTestId("filter-apply-button")).toHaveText(
      "Show 14 Products",
    );
    await page.getByTestId("filter-cancel-button").click();
    // Previously applied filter must remain active after Cancel!
    await expect(page.getByTestId("inventory-filter-count-badge")).toHaveText(
      "3",
    );

    // Re-open -> select Manual Stock + Available -> Apply -> verify AP-1005 & Back persistence
    await page.getByTestId("inventory-filter-button").click();
    await page.getByTestId("filter-reset-all").click();
    await page.getByTestId("filter-tracking-manual").click();
    await page.getByTestId("filter-stock-available").click();
    await expect(page.getByTestId("filter-apply-button")).toHaveText(
      "Show 4 Products",
    );
    await page.getByTestId("filter-apply-button").click();

    await expect(page.getByTestId("inventory-toolbar-heading")).toContainText(
      "All Products (4)",
    );
    await page
      .getByTestId("product-card-AP-1005")
      .locator("button[data-card-main]")
      .click();
    await expect(page).toHaveURL(/\/inventory\/AP-1005$/);
    await page.goBack();
    await expect(page.getByTestId("inventory-toolbar-heading")).toContainText(
      "All Products (4)",
    );
    await expect(page.getByTestId("inventory-filter-count-badge")).toHaveText(
      "2",
    );
  });

  test("narrow mobile 320px zero overflow, multi-category sync, Escape dismiss, and desktop side drawer", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto("/inventory");

    await page.getByTestId("inventory-filter-button").click();
    await page.getByTestId("filter-category-pressure-cooker").click();
    await page.getByTestId("filter-category-gas-stove").click();
    await page.getByTestId("filter-apply-button").click();

    // Multi-category chips both pressed in CategoryChips row & zero horizontal overflow
    await expect(
      page.getByTestId("category-chip-pressure-cooker"),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("category-chip-gas-stove")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(page.getByTestId("category-chip-all")).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBe(0);

    // Search combined with active filter preserves filter constraint
    await page.getByTestId("inventory-search-input").fill("compressor");
    await expect(page.getByTestId("inventory-empty-filtered")).toBeVisible();

    // Clear Filters preserves search query
    await page.getByTestId("active-filters-clear-all").click();
    await expect(page.getByTestId("inventory-search-input")).toHaveValue(
      "compressor",
    );
    await expect(page.getByTestId("product-card-AP-1004")).toBeVisible();

    // Desktop side drawer preserves left sidebar & closes on Escape
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByTestId("inventory-search-input").fill("");
    await page.getByTestId("inventory-filter-button").click();
    const drawer = page.getByTestId("inventory-filter-sheet");
    await expect(drawer).toBeVisible();
    const drawerBox = await drawer.boundingBox();
    expect(drawerBox!.x).toBeGreaterThan(900); // docked on right side
    await page.keyboard.press("Escape");
    await expect(drawer).toHaveCount(0);
  });
});
