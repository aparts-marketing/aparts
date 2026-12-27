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

test.describe("Phase 05.5 Retail & Wholesale Price Display", () => {
  test("mobile bottom sheet supports all 4 modes, auto-closes, leaks zero hidden prices, compacts cards, and supports Android Back", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/inventory");

    const selector = page.getByTestId("price-display-selector");
    await expect(selector).toHaveAttribute("data-price-mode", "both");
    await expect(selector).toContainText("Both Prices");

    const gasketList = page.getByTestId("product-card-AP-1002");
    const burnerList = page.getByTestId("product-card-AP-1001");
    const bothBurnerHeight = (await burnerList.boundingBox())!.height;
    await expect(gasketList.getByTestId("product-retail-price")).toHaveText(
      "₹120",
    );
    await expect(gasketList.getByTestId("product-wholesale-price")).toHaveText(
      "₹100",
    );

    // Open mobile bottom sheet & dismiss with browser/Android Back without changing mode
    await selector.click();
    await expect(page.getByTestId("price-display-sheet")).toBeVisible();
    await page.goBack();
    await expect(page.getByTestId("price-display-sheet")).toBeHidden();
    await expect(selector).toHaveAttribute("data-price-mode", "both");

    // Switch to Retail Only — wholesale completely absent from DOM & text
    await selector.click();
    await page.getByTestId("price-mode-option-retail").click();
    await expect(page.getByTestId("price-display-sheet")).toBeHidden();
    await expect(selector).toContainText("Retail Only");
    await expect(gasketList.getByTestId("product-retail-price")).toHaveText(
      "₹120",
    );
    await expect(gasketList.getByTestId("product-wholesale-price")).toHaveCount(
      0,
    );
    expect(await gasketList.innerText()).not.toContain("Wholesale");
    expect(await gasketList.innerText()).not.toContain("₹100");
    expect(await gasketList.innerHTML()).not.toContain("₹100");

    // Missing retail price (AP-1008) shows "—" in Retail Only mode
    await expect(
      page
        .getByTestId("product-card-AP-1008")
        .getByTestId("product-retail-price"),
    ).toHaveText("—");

    // Switch to Wholesale Only — retail completely absent
    await selector.click();
    await page.getByTestId("price-mode-option-wholesale").click();
    await expect(selector).toContainText("Wholesale Only");
    await expect(gasketList.getByTestId("product-retail-price")).toHaveCount(0);
    await expect(gasketList.getByTestId("product-wholesale-price")).toHaveText(
      "₹100",
    );
    expect(await gasketList.innerText()).not.toContain("Retail");
    expect(await gasketList.innerText()).not.toContain("₹120");
    expect(await gasketList.innerHTML()).not.toContain("₹120");

    // Switch to Grid View — preserves Wholesale Only mode
    await page.getByTestId("view-mode-grid").click();
    const gasketGrid = page.getByTestId("product-grid-card-AP-1002");
    const singleGridHeight = (await gasketGrid.boundingBox())!.height;
    await expect(gasketGrid.getByTestId("product-retail-price")).toHaveCount(0);
    await expect(gasketGrid.getByTestId("product-wholesale-price")).toHaveText(
      "₹100",
    );

    // Switch to Hide Prices — removes price blocks completely & compacts cards
    await selector.click();
    await page.getByTestId("price-mode-option-hidden").click();
    await expect(selector).toContainText("Hide Prices");
    await expect(gasketGrid.getByTestId("product-price-display")).toHaveCount(
      0,
    );
    const hiddenGridHeight = (await gasketGrid.boundingBox())!.height;
    expect(hiddenGridHeight).toBeLessThan(singleGridHeight);
    expect(
      await page.getByTestId("inventory-product-content").innerText(),
    ).not.toContain("₹");
    expect(
      await page.getByTestId("inventory-product-content").innerHTML(),
    ).not.toContain("₹");

    // 2-line List View card also compacts when prices are hidden
    await page.getByTestId("view-mode-list").click();
    const hiddenBurnerHeight = (await burnerList.boundingBox())!.height;
    expect(hiddenBurnerHeight).toBeLessThan(bothBurnerHeight);

    // Persistence across browser reload (zero flash back to Both Prices)
    await page.reload();
    await expect(selector).toHaveAttribute("data-price-mode", "hidden");
    await expect(
      page.getByTestId("inventory-product-content").locator("text=₹"),
    ).toHaveCount(0);

    // Category/search filtering preserves hidden mode
    await page.getByTestId("category-chip-pressure-cooker").click();
    await expect(selector).toContainText("Hide Prices");
    await page.getByTestId("inventory-search-input").fill("gasket");
    await expect(gasketList.getByTestId("product-price-display")).toHaveCount(
      0,
    );

    // Photo viewer remains completely free of financial information
    await page.getByTestId("product-image-AP-1002").click();
    await expect(page.getByTestId("product-image-viewer")).toBeVisible();
    expect(
      await page.getByTestId("product-image-viewer").innerText(),
    ).not.toMatch(/₹|retail|wholesale/i);
    await page.keyboard.press("Escape");

    // Separate from Home Screen financial privacy toggle
    await page.goto("/");
    const homePrivacy = await page.evaluate(() =>
      window.localStorage.getItem("aparts-hide-sales-amounts"),
    );
    expect(homePrivacy).not.toBe("true");
    await expect(page.getByTestId("summary-total-sales")).toHaveText("₹18,750");

    // Returning to Inventory preserves Hide Prices
    await page.goto("/inventory");
    await expect(selector).toHaveAttribute("data-price-mode", "hidden");
  });

  test("desktop dropdown supports keyboard navigation, Escape, outside click, and stays overflow-free across all 7 viewports", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/inventory");

    const selector = page.getByTestId("price-display-selector");
    await selector.click();
    await expect(page.getByTestId("price-display-dropdown")).toBeVisible();

    // Dropdown must never include a Purchase Price option
    expect(
      await page.getByTestId("price-display-dropdown").innerText(),
    ).not.toMatch(/purchase|cost|profit|margin/i);

    // Keyboard Home -> Retail Only -> Enter
    await page.keyboard.press("Home");
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("price-display-dropdown")).toBeHidden();
    await expect(selector).toHaveAttribute("data-price-mode", "retail");

    // Escape closes dropdown & keeps focus on trigger
    await selector.click();
    await expect(page.getByTestId("price-display-dropdown")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("price-display-dropdown")).toBeHidden();
    await expect(selector).toBeFocused();

    // Outside click closes dropdown
    await selector.click();
    await page.getByTestId("inventory-title").click();
    await expect(page.getByTestId("price-display-dropdown")).toBeHidden();

    // Verify 0px overflow & >=44px selector height across all 7 viewports in Wholesale Only (longest label)
    await selector.click();
    await page.getByTestId("price-mode-option-wholesale").click();

    for (const vp of VIEWPORTS) {
      await page.setViewportSize(vp);
      const audit = await page.evaluate(() => {
        const overflow =
          document.documentElement.scrollWidth - window.innerWidth;
        const btn = document
          .querySelector("[data-testid='price-display-selector']")
          ?.getBoundingClientRect();
        return {
          overflow,
          btnH: btn ? Math.round(btn.height) : 0,
        };
      });
      expect(audit.overflow, `overflow at ${vp.width}px`).toBeLessThanOrEqual(
        0,
      );
      expect(
        audit.btnH,
        `selector height at ${vp.width}px`,
      ).toBeGreaterThanOrEqual(44);
    }
  });
});
