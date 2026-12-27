import { expect, test } from "@playwright/test";

test.describe("Phase 06.2 Intelligent Product Search", () => {
  test("shows Did you mean suggestion, similar results notice, accepts suggestion, and protects numeric tokens", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/inventory");
    await page.evaluate(() => window.localStorage.clear());
    await page.reload();

    const input = page.getByTestId("inventory-search-input");

    // 1. Typo "gaskit" -> fuzzy match AP-1002 + Did you mean "Gasket"? + similar notice
    await input.fill("gaskit");
    await expect(page.getByTestId("product-card-AP-1002")).toBeVisible();
    await expect(page.getByTestId("search-did-you-mean")).toContainText(
      "Gasket",
    );
    await expect(page.getByTestId("search-similar-notice")).toContainText(
      "Showing similar results for 'gaskit'",
    );
    await expect(page.getByTestId("search-result-count")).toContainText(
      "similar product found",
    );

    // Original query stays unchanged until user accepts suggestion
    await expect(input).toHaveValue("gaskit");

    // Accept suggestion -> replaces query with "Gasket" and saves to Recent Searches
    await page.getByTestId("search-did-you-mean").click();
    await expect(input).toHaveValue("Gasket");
    await expect(page.getByTestId("search-suggestion-bar")).toHaveCount(0);
    await expect(page.getByTestId("product-card-AP-1002")).toBeVisible();

    // 2. Multi-word typo + protected measurement "Gaskit 5L" -> suggests "Gasket 5L"
    await input.fill("Gaskit 5L");
    await expect(page.getByTestId("product-card-AP-1002")).toBeVisible();
    await expect(page.getByTestId("search-did-you-mean")).toContainText(
      "Gasket 5L",
    );

    // 3. Multi-word typo "washng machin" -> Washing Machine products
    await input.fill("washng machin");
    await expect(page.getByTestId("product-card-AP-1003")).toBeVisible();
    await expect(page.getByTestId("product-card-AP-1006")).toBeVisible();
    await expect(page.getByTestId("product-card-AP-1014")).toBeVisible();

    // 4. Genuine no-results for protected random token "xyzabc123"
    await input.fill("xyzabc123");
    await expect(page.getByTestId("inventory-empty-filtered")).toBeVisible();
    await expect(page.getByTestId("inventory-empty-filtered")).toContainText(
      "No products found",
    );
    await expect(page.getByTestId("search-suggestion-bar")).toHaveCount(0);

    // Ensure "xyzabc123" is NOT saved even on Enter
    await input.press("Enter");
    const storedAfterNoMatch = await page.evaluate(() =>
      window.localStorage.getItem("aparts.inventory.recentSearches"),
    );
    expect(storedAfterNoMatch ?? "").not.toContain("xyzabc123");

    // 5. Category + Grid View preservation with fuzzy search ("burnar" in Gas Stove)
    await page.getByTestId("category-chip-gas-stove").click();
    await page.getByTestId("view-mode-grid").click();
    await input.fill("burnar");
    await expect(page.getByTestId("search-did-you-mean")).toContainText(
      "Burner",
    );
    await expect(page.getByTestId("product-grid-card-AP-1001")).toBeVisible();
    await expect(page.getByTestId("view-mode-grid")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  test("manages Recent Searches lifecycle: save, show/hide, remove single, clear all confirm, and persistence", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto("/inventory");
    await page.evaluate(() => window.localStorage.clear());
    await page.reload();

    const input = page.getByTestId("inventory-search-input");

    // Empty history -> panel must stay hidden on focus
    await input.focus();
    await expect(page.getByTestId("recent-search-panel")).toHaveCount(0);

    // Submit meaningful searches via Enter (and verify no horizontal overflow at 320px)
    for (const q of [
      "burner",
      "gasket",
      "valve",
      "compressor",
      "thermostat",
      "knob",
    ]) {
      await input.fill(q);
      await input.press("Enter");
    }

    // Clear input and focus -> panel opens showing max 5 initially + "Show more (1)"
    await input.fill("");
    await input.focus();
    const panel = page.getByTestId("recent-search-panel");
    await expect(panel).toBeVisible();
    await expect(page.getByTestId("recent-search-item")).toHaveCount(5);
    await expect(page.getByTestId("recent-search-toggle-more")).toContainText(
      "Show more (1)",
    );

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBe(0);

    // Expand to see 6th entry
    await page.getByTestId("recent-search-toggle-more").click();
    await expect(page.getByTestId("recent-search-item")).toHaveCount(6);

    // Remove single entry ("valve") — must NOT execute search
    await page
      .getByRole("button", { name: "Remove valve from recent searches" })
      .click();
    await expect(input).toHaveValue("");
    await expect(page.getByTestId("recent-search-item")).toHaveCount(5);

    // Selecting "gasket" runs search, closes panel, and moves it to top after reload
    await page
      .getByTestId("recent-search-select")
      .filter({ hasText: "gasket" })
      .click();
    await expect(input).toHaveValue("gasket");
    await expect(panel).toHaveCount(0);
    await expect(page.getByTestId("product-card-AP-1002")).toBeVisible();

    // Persistence across refresh
    await page.reload();
    const refreshedInput = page.getByTestId("inventory-search-input");
    await refreshedInput.focus();
    await expect(page.getByTestId("recent-search-select").first()).toHaveText(
      "gasket",
    );

    // Clear all -> confirmation sheet -> Cancel keeps history, Clear all removes only recent searches
    await page.getByTestId("recent-search-clear-all").click();
    await expect(
      page.getByTestId("clear-recent-searches-dialog"),
    ).toBeVisible();
    await page.getByTestId("clear-recent-searches-cancel").click();
    await expect(page.getByTestId("clear-recent-searches-dialog")).toHaveCount(
      0,
    );

    await refreshedInput.focus();
    await expect(page.getByTestId("recent-search-panel")).toBeVisible();
    await page.getByTestId("recent-search-clear-all").click();
    await page.getByTestId("clear-recent-searches-confirm").click();

    await refreshedInput.focus();
    await expect(page.getByTestId("recent-search-panel")).toHaveCount(0);

    const cleared = await page.evaluate(() =>
      window.localStorage.getItem("aparts.inventory.recentSearches"),
    );
    expect(cleared).toBeNull();
  });
});
