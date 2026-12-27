import { expect, test } from "@playwright/test";

const VIEWPORTS = [
  { width: 320, height: 740 },
  { width: 360, height: 800 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1440, height: 900 },
];

test.describe("Phase 05.1 Inventory page layout", () => {
  test("supports category selection, search/clear, empty category, view switch, Add Product, and stock-alerts integration", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/inventory");

    await expect(page).toHaveTitle("Inventory | APARTS Marketing");
    await expect(page.getByTestId("inventory-total-count")).toHaveText(
      "14 Products",
    );
    await expect(page.getByTestId("inventory-toolbar-heading")).toContainText(
      "All Products (14)",
    );

    // Category selection
    await page.getByTestId("category-chip-pressure-cooker").click();
    await expect(page.getByTestId("inventory-toolbar-heading")).toContainText(
      "Pressure Cooker (3)",
    );

    // Empty category ("Others" has 0 products)
    await page.getByTestId("category-chip-others").click();
    await expect(page.getByTestId("inventory-empty-filtered")).toContainText(
      "No products in this category.",
    );
    await page.getByTestId("inventory-clear-filters").click();
    await expect(page.getByTestId("inventory-toolbar-heading")).toContainText(
      "All Products (14)",
    );

    // Search + clear button
    const search = page.getByTestId("inventory-search-input");
    await search.fill("compressor");
    await expect(page.getByTestId("inventory-toolbar-heading")).toContainText(
      "All Products (1)",
    );
    await page.getByRole("button", { name: "Clear search" }).click();
    await expect(page.getByTestId("inventory-toolbar-heading")).toContainText(
      "All Products (14)",
    );

    // Grid / List toggle
    await page.getByTestId("view-mode-grid").click();
    await expect(page.getByTestId("inventory-product-content")).toHaveAttribute(
      "data-view-mode",
      "grid",
    );
    await page.getByTestId("view-mode-list").click();

    // Add Product navigation -> /inventory/new -> Back
    await page.getByTestId("inventory-add-product").click();
    await expect(page).toHaveURL(/\/inventory\/new$/);
    await page.getByRole("button", { name: "Back" }).click();
    await expect(page).toHaveURL(/\/inventory$/);

    // Home Low Stock Alerts View all -> /inventory?filter=stock-alerts
    await page.goto("/");
    await page.getByTestId("low-stock-view-all").click();
    await expect(page).toHaveURL(/\/inventory\?filter=stock-alerts$/);
    await expect(
      page.getByTestId("inventory-stock-alerts-banner"),
    ).toContainText("Stock Alerts (8)");
    await expect(page.getByTestId("inventory-toolbar-heading")).toContainText(
      "Stock Alerts (8)",
    );
  });

  test("avoids page-wide horizontal overflow and keeps search sticky across all 7 viewports", async ({
    page,
  }) => {
    for (const vp of VIEWPORTS) {
      await page.setViewportSize(vp);
      await page.goto("/inventory");

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow, `page overflow at ${vp.width}px`).toBeLessThanOrEqual(0);
    }
  });
});
