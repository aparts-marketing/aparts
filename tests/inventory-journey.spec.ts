import { expect, test } from "@playwright/test";

test.describe("Phase 05.10 Inventory UI Final Refinement & Integration Journey", () => {
  test("keeps single global header search button available on Home and Inventory (Phase 06.4)", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await expect(
      page
        .locator("header")
        .getByRole("button", { name: "Search products or SKU" }),
    ).toBeVisible();

    await page.goto("/inventory");
    await expect(
      page
        .locator("header")
        .getByRole("button", { name: "Search products or SKU" }),
    ).toHaveCount(1);
    await expect(page.getByTestId("inventory-search-input")).toBeVisible();
  });

  test("executes complete user journey with independent touch targets and full state preservation", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });

    // 1. Open Inventory
    await page.goto("/inventory");
    await expect(page.getByTestId("inventory-page")).toBeVisible();

    // 2. Select category = Gas Stove
    await page.getByTestId("category-chip-gas-stove").click();
    await expect(page.getByTestId("inventory-toolbar-heading")).toContainText(
      "Gas Stove",
    );

    // 3. Select Grid View
    await page.getByTestId("view-mode-grid").click();
    await expect(page.getByTestId("inventory-product-content")).toHaveAttribute(
      "data-view-mode",
      "grid",
    );

    // 4. Select Retail Only
    await page.getByTestId("price-display-selector").click();
    await page.getByTestId("price-mode-option-retail").click();
    await expect(page.getByTestId("price-display-selector")).toHaveAttribute(
      "data-price-mode",
      "retail",
    );

    // Touch conflict checks on AP-1001 card:
    // - Stock badge opens ONLY Stock Information sheet
    await page.getByTestId("stock-badge-AP-1001").click();
    await expect(page.getByTestId("stock-information-sheet")).toBeVisible();
    await expect(page.getByTestId("product-image-viewer")).toBeHidden();
    await expect(page.getByTestId("product-action-sheet")).toBeHidden();
    await expect(page).toHaveURL(/\/inventory$/);
    await page.goBack();
    await expect(page.getByTestId("stock-information-sheet")).toBeHidden();

    // - Three-dot button opens ONLY Quick Actions sheet
    await page
      .getByTestId("product-grid-card-AP-1001")
      .getByTestId("product-card-actions")
      .click();
    await expect(page.getByTestId("product-action-sheet")).toBeVisible();
    await expect(page.getByTestId("product-image-viewer")).toBeHidden();
    await expect(page).toHaveURL(/\/inventory$/);
    await page.goBack();
    await expect(page.getByTestId("product-action-sheet")).toBeHidden();

    // 5. Scroll down, open product photograph, close photograph
    await page
      .getByTestId("product-grid-card-AP-1012")
      .scrollIntoViewIfNeeded();
    await page.getByTestId("product-grid-image-AP-1012").click();
    await expect(page.getByTestId("product-image-viewer")).toBeVisible();
    await expect(page).toHaveURL(/\/inventory$/);
    // Customer-safe: no prices or cost text
    expect(
      await page.getByTestId("product-image-viewer").innerText(),
    ).not.toMatch(/₹|retail|wholesale|cost|profit|stock/i);
    await page.goBack();
    await expect(page.getByTestId("product-image-viewer")).toBeHidden();

    // 6. Open Product Details & return to Inventory
    await page.getByTestId("inventory-item-AP-1012").click();
    await expect(page).toHaveURL(/\/inventory\/AP-1012$/);
    await page.getByRole("button", { name: "Back" }).click();
    await expect(page).toHaveURL(/\/inventory$/);

    // 7. Verify ALL state preserved
    await expect(page.getByTestId("inventory-product-content")).toHaveAttribute(
      "data-view-mode",
      "grid",
    );
    await expect(page.getByTestId("inventory-toolbar-heading")).toContainText(
      "Gas Stove",
    );
    await expect(page.getByTestId("price-display-selector")).toHaveAttribute(
      "data-price-mode",
      "retail",
    );

    // 8. Switch to List View: category & price mode still preserved
    await page.getByTestId("view-mode-list").dispatchEvent("click");
    await expect(page.getByTestId("inventory-product-content")).toHaveAttribute(
      "data-view-mode",
      "list",
    );
    await expect(page.getByTestId("inventory-toolbar-heading")).toContainText(
      "Gas Stove",
    );
    await expect(page.getByTestId("price-display-selector")).toHaveAttribute(
      "data-price-mode",
      "retail",
    );
  });
});
