import { expect, test } from "@playwright/test";

test.describe("Phase 06.1 Smart Product Search", () => {
  test("refines search input attributes, performs instant multi-keyword/SKU search with highlights, and preserves state", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/inventory");

    const input = page.getByTestId("inventory-search-input");
    await expect(input).toHaveAttribute(
      "placeholder",
      "Search by name, SKU or keyword",
    );
    await expect(input).toHaveAttribute("enterkeyhint", "search");
    await expect(input).toHaveAttribute("autocapitalize", "none");
    await expect(input).toHaveAttribute("autocorrect", "off");
    await expect(input).toHaveAttribute("spellcheck", "false");

    const inputStyle = await input.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return {
        height: Math.round(r.height),
        fontSize: window.getComputedStyle(el).fontSize,
      };
    });
    expect(inputStyle.height).toBeGreaterThanOrEqual(44);
    expect(inputStyle.fontSize).toBe("16px");

    // History length must NOT grow per typed character
    const historyBefore = await page.evaluate(() => window.history.length);

    // Multi-keyword reversed order search ("burner brass")
    await input.fill("burner brass");
    await expect(page.getByTestId("search-result-count")).toHaveText(
      "1 product found",
    );
    await expect(page.getByTestId("product-card-AP-1001")).toBeVisible();
    // Safe React <mark> highlight rendered inside ProductName
    await expect(
      page.getByTestId("product-card-AP-1001").locator("mark").first(),
    ).toBeVisible();

    // Measurement-equivalent search ("gasket 5ltr" matches "Pressure Cooker Gasket 5L")
    await input.fill("gasket 5ltr");
    await expect(page.getByTestId("search-result-count")).toHaveText(
      "1 product found",
    );
    await expect(page.getByTestId("product-card-AP-1002")).toBeVisible();

    // Hyphenless SKU search ranks exact match first with highlight
    await input.fill("ap1004");
    await expect(page.getByTestId("search-result-count")).toHaveText(
      "1 product found",
    );
    await expect(page.getByTestId("product-card-AP-1004")).toBeVisible();
    await expect(
      page
        .getByTestId("product-card-AP-1004")
        .getByTestId("product-sku")
        .locator("mark"),
    ).toBeVisible();

    // Pressing Enter blurs input (dismisses mobile keyboard) while keeping results
    await input.press("Enter");
    await expect(input).not.toBeFocused();
    await expect(page.getByTestId("product-card-AP-1004")).toBeVisible();

    // Typing search queries and switching views must NOT create extra history entries
    const historyAfterTyping = await page.evaluate(() => window.history.length);
    expect(historyAfterTyping).toBe(historyBefore);

    // Preserves query across Grid View switch & price mode change & Product Details Back
    await page.getByTestId("view-mode-grid").click();
    await page.getByTestId("price-display-selector").click();
    await page.getByTestId("price-mode-option-retail").click();
    await page.getByTestId("inventory-item-AP-1004").click();
    await expect(page).toHaveURL(/\/inventory\/AP-1004$/);
    await page.getByRole("button", { name: "Back" }).click();
    await expect(page).toHaveURL(/\/inventory$/);
    await expect(input).toHaveValue("ap1004");
    await expect(page.getByTestId("inventory-product-content")).toHaveAttribute(
      "data-view-mode",
      "grid",
    );
    await expect(page.getByTestId("price-display-selector")).toHaveAttribute(
      "data-price-mode",
      "retail",
    );

    // Clear button restores products while preserving category/price/view mode
    await page.getByRole("button", { name: "Clear search" }).click();
    await expect(input).toHaveValue("");
    await expect(input).toBeFocused();
    await expect(page.getByTestId("search-result-count")).toHaveCount(0);
    await expect(page.getByTestId("inventory-product-content")).toHaveAttribute(
      "data-view-mode",
      "grid",
    );
    await expect(page.getByTestId("price-display-selector")).toHaveAttribute(
      "data-price-mode",
      "retail",
    );
  });

  test("renders safe SearchEmptyState with Clear Search, Add Product, and Clear Filters when active filters apply", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto("/inventory");

    // Apply category filter then search something unmatched containing HTML characters
    await page.getByTestId("category-chip-gas-stove").click();
    const input = page.getByTestId("inventory-search-input");
    const rawQuery = "<script>alert(1)</script>";
    await input.fill(rawQuery);

    const empty = page.getByTestId("inventory-empty-filtered");
    await expect(empty).toBeVisible();
    await expect(empty).toContainText("No products found");
    await expect(empty).toContainText(
      "Try a different product name, SKU or keyword.",
    );
    // Rendered safely as plain text (no injected script tag)
    await expect(page.getByTestId("search-empty-query")).toContainText(
      rawQuery,
    );
    await expect(empty.locator("script")).toHaveCount(0);
    await expect(page.getByTestId("search-active-filters-note")).toBeVisible();

    // Zero horizontal overflow at 320px
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);

    // Clear Search keeps category filter active
    await page.getByTestId("search-empty-clear").click();
    await expect(input).toHaveValue("");
    await expect(page.getByTestId("inventory-toolbar-heading")).toContainText(
      "Gas Stove",
    );

    // Verify Add Product button navigates to /inventory/new
    await input.fill("unknownproduct");
    await page.getByTestId("search-empty-add-product").click();
    await expect(page).toHaveURL(/\/inventory\/new$/);
  });
});
