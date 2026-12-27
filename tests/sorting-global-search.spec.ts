import { expect, test } from "@playwright/test";

test.describe("Phase 06.4 Sorting & Global Product Search", () => {
  test("sorts inventory, persists preference, respects price visibility fallback, and fits 320px", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto("/inventory");
    await page.evaluate(() => window.localStorage.clear());
    await page.reload();

    // Open Sort sheet & apply Retail Price: Low to High
    await page.getByTestId("inventory-sort-button").click();
    await expect(page.getByTestId("inventory-sort-sheet")).toBeVisible();
    await page.getByTestId("sort-option-retail_asc").click();
    await expect(page.getByTestId("inventory-sort-sheet")).toHaveCount(0);

    // Zero horizontal overflow at 320px even with non-default sort active
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBe(0);

    // Missing retail prices (AP-1008, AP-1015) must appear at the end; AP-1012 (₹45) first
    const firstSku = await page
      .locator("[data-product-sku]")
      .first()
      .getAttribute("data-product-sku");
    expect(firstSku).toBe("AP-1012");

    // Persistence across reload
    await page.reload();
    await expect(page.getByTestId("inventory-sort-button")).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    // Hide Prices hides price sort options and falls back to Default automatically
    await page.getByTestId("price-display-selector").click();
    await page.getByTestId("price-mode-option-hidden").click();
    await expect(page.getByTestId("inventory-sort-button")).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    await page.getByTestId("inventory-sort-button").click();
    await expect(page.getByTestId("sort-option-retail_asc")).toHaveCount(0);
    await expect(page.getByTestId("sort-option-wholesale_asc")).toHaveCount(0);
    await page.getByTestId("sort-sheet-close").click();
  });

  test("global search from Billing supports nested Back layers, View all ?q= handoff, and Ctrl+K", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });

    // Start on Billing (and verify global Search icon is available across routes)
    await page.goto("/billing");
    await page
      .locator("header")
      .getByRole("button", { name: "Search products or SKU" })
      .click();

    const overlay = page.getByTestId("global-search-overlay");
    await expect(overlay).toBeVisible();
    const input = page.getByTestId("global-search-input");
    await expect(input).toBeFocused();
    await expect(input).toHaveAttribute(
      "placeholder",
      "Search products by name, SKU or keyword",
    );

    // Typo-tolerant search reuses Phase 06.2 fuzzy engine
    await input.fill("gaskit");
    await expect(page.getByTestId("search-did-you-mean")).toContainText(
      "Gasket",
    );
    await expect(
      page.getByTestId("global-search-result-AP-1002"),
    ).toBeVisible();

    // Layer 2: Product Quick Preview
    await page.getByTestId("global-search-result-AP-1002").click();
    await expect(page.getByTestId("product-quick-preview")).toBeVisible();

    // Layer 3: Full-screen Photo Viewer
    await page.getByTestId("quick-preview-image-button").click();
    await expect(page.getByTestId("product-image-viewer")).toBeVisible();

    // Nested Back closes ONE layer at a time:
    // Photo Viewer -> Product Preview -> Global Search -> /billing
    await page.goBack();
    await expect(page.getByTestId("product-image-viewer")).toHaveCount(0);
    await expect(page.getByTestId("product-quick-preview")).toBeVisible();

    await page.goBack();
    await expect(page.getByTestId("product-quick-preview")).toHaveCount(0);
    await expect(overlay).toBeVisible();

    await page.goBack();
    await expect(overlay).toHaveCount(0);
    await expect(page).toHaveURL(/\/billing$/);

    // Re-open on /inventory with stale category filter -> View all results clears category hiding
    await page.goto("/inventory");
    await page.getByTestId("category-chip-gas-stove").click();
    await page
      .locator("header")
      .getByRole("button", { name: "Search products or SKU" })
      .click();
    await page.getByTestId("global-search-input").fill("gasket");
    await expect(page.getByTestId("global-search-view-all")).toContainText(
      "View all 1 result",
    );
    await page.getByTestId("global-search-view-all").click();
    await expect(page).toHaveURL(/\/inventory\?q=gasket$/);
    await expect(page.getByTestId("product-card-AP-1002")).toBeVisible();

    // Desktop Ctrl+K shortcut opens overlay & ArrowDown + Enter opens preview; Escape closes layers
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");
    await expect(
      page
        .locator("header")
        .getByRole("button", { name: "Search products or SKU" }),
    ).toBeVisible();
    await page.locator("main").click({ position: { x: 20, y: 20 } });
    await page.keyboard.press("Control+k");
    await expect(page.getByTestId("global-search-overlay")).toBeVisible();
    await page.getByTestId("global-search-input").fill("burner");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("product-quick-preview")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("product-quick-preview")).toHaveCount(0);
    await expect(page.getByTestId("global-search-overlay")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("global-search-overlay")).toHaveCount(0);
  });
});
