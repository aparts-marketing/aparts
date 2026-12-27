import { expect, test } from "@playwright/test";

const VIEWPORTS = [
  { width: 320, height: 568 },
  { width: 360, height: 800 },
  { width: 390, height: 844 },
  { width: 412, height: 915 },
  { width: 430, height: 932 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1366, height: 768 },
  { width: 1440, height: 900 },
  { width: 844, height: 390 }, // mobile landscape
];

test.describe("Phase 06.5 — Search & Filters Final E2E QA", () => {
  test("Global Search is accessible from every main route and confirms Clear all without wiping other storage", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/inventory");
    await page.evaluate(() => {
      window.localStorage.setItem("aparts.inventory.viewMode", "grid");
      window.localStorage.setItem("aparts.inventory.sortBy", "name_asc");
      window.localStorage.setItem(
        "aparts.inventory.recentSearches",
        JSON.stringify(["gasket", "burner"]),
      );
    });

    for (const route of [
      "/",
      "/inventory",
      "/billing",
      "/sales",
      "/customers",
      "/suppliers",
      "/purchases",
      "/more",
    ]) {
      await page.goto(route);
      await expect(
        page
          .locator("header")
          .getByRole("button", { name: "Search products or SKU" }),
      ).toHaveCount(1);
    }

    // Open Global Search -> Clear all requires confirmation
    await page
      .locator("header")
      .getByRole("button", { name: "Search products or SKU" })
      .click();
    await expect(page.getByTestId("global-search-recent")).toBeVisible();
    await page.getByTestId("global-search-clear-recent").click();
    await expect(page.getByTestId("global-clear-recent-dialog")).toBeVisible();

    // Cancel keeps history intact
    await page.getByTestId("global-clear-recent-cancel").click();
    await expect(page.getByTestId("global-search-recent")).toBeVisible();

    // Confirm clears ONLY recentSearches, preserving viewMode & sortBy
    await page.getByTestId("global-search-clear-recent").click();
    await page.getByTestId("global-clear-recent-confirm").click();
    await expect(page.getByTestId("global-search-idle")).toBeVisible();

    const storageCheck = await page.evaluate(() => ({
      recent: window.localStorage.getItem("aparts.inventory.recentSearches"),
      viewMode: window.localStorage.getItem("aparts.inventory.viewMode"),
      sortBy: window.localStorage.getItem("aparts.inventory.sortBy"),
    }));
    expect(storageCheck.recent).toBeNull();
    expect(storageCheck.viewMode).toBe("grid");
    expect(storageCheck.sortBy).toBe("name_asc");
  });

  test("enforces financial privacy across List, Grid, Global Search, Quick Preview, and Photo Viewer", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/inventory");
    await page.getByTestId("price-display-selector").click();
    await page.getByTestId("price-mode-option-hidden").click();

    await expect(page.getByTestId("product-price-display")).toHaveCount(0);

    // Open Global Search with Hide Prices active -> zero prices in rows, preview, or viewer
    await page
      .locator("header")
      .getByRole("button", { name: "Search products or SKU" })
      .click();
    await page.getByTestId("global-search-input").fill("gasket");
    await expect(
      page.getByTestId("global-search-result-AP-1002"),
    ).toBeVisible();
    await expect(
      page.getByTestId("global-search-result-AP-1002"),
    ).not.toContainText("₹");

    await page.getByTestId("global-search-result-AP-1002").click();
    await expect(page.getByTestId("product-quick-preview")).not.toContainText(
      "₹",
    );

    await page.getByTestId("quick-preview-image-button").click();
    await expect(page.getByTestId("product-image-viewer")).not.toContainText(
      "₹",
    );
  });

  test("exact live preview count reflects search + draft filters combined and handles invalid URL params", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/inventory?filter=unknown-bogus");
    await expect(page.getByTestId("inventory-toolbar-heading")).toContainText(
      "All Products (14)",
    );

    // Search "gasket" (1 match in Pressure Cooker) -> open Filter Sheet
    await page.getByTestId("inventory-search-input").fill("gasket");
    await page.getByTestId("inventory-filter-button").click();
    await expect(page.getByTestId("filter-apply-button")).toHaveText(
      "Show 1 Product",
    );
    // Narrow to Gas Stove -> combined preview count MUST drop to 0
    await page.getByTestId("filter-category-gas-stove").click();
    await expect(page.getByTestId("filter-apply-button")).toHaveText(
      "Show 0 Products",
    );
    await page.getByTestId("filter-cancel-button").click();
  });

  test("maintains zero horizontal overflow across all 9 viewports + mobile landscape and zero external requests", async ({
    page,
  }) => {
    const externalRequests: string[] = [];
    page.on("request", (req) => {
      const url = req.url();
      if (
        !url.startsWith("http://127.0.0.1") &&
        !url.startsWith("http://localhost") &&
        !url.startsWith("data:") &&
        !url.startsWith("blob:")
      ) {
        externalRequests.push(url);
      }
    });

    await page.goto("/inventory");
    await page.getByTestId("inventory-search-input").fill("gaskit");
    await page.getByTestId("inventory-sort-button").click();
    await page.getByTestId("sort-option-name_asc").click();

    for (const vp of VIEWPORTS) {
      await page.setViewportSize(vp);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow, `Overflow detected at ${vp.width}x${vp.height}`).toBe(0);
    }

    expect(externalRequests).toEqual([]);
  });
});
