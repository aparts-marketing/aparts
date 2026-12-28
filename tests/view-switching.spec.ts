import { expect, test } from "@playwright/test";

test.describe("Phase 05.8 List & Grid View Switching", () => {
  test("persists viewMode independently, handles invalid/blocked storage, and avoids extra history entries", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/inventory");

    const listBtn = page.getByTestId("view-mode-list");
    const gridBtn = page.getByTestId("view-mode-grid");
    const content = page.getByTestId("inventory-product-content");

    // Default first-visit view is List View with >=44px touch targets & aria-pressed
    await expect(content).toHaveAttribute("data-view-mode", "list");
    await expect(listBtn).toHaveAttribute("aria-pressed", "true");
    await expect(gridBtn).toHaveAttribute("aria-pressed", "false");
    const listBox = await listBtn.boundingBox();
    const gridBox = await gridBtn.boundingBox();
    expect(listBox?.width).toBeGreaterThanOrEqual(44);
    expect(listBox?.height).toBeGreaterThanOrEqual(44);
    expect(gridBox?.width).toBeGreaterThanOrEqual(44);
    expect(gridBox?.height).toBeGreaterThanOrEqual(44);

    // Record history length before rapid view switching
    const historyLengthBefore = await page.evaluate(
      () => window.history.length,
    );

    // Switch Grid -> List -> Grid rapidly: must NOT create browser history entries
    await gridBtn.click();
    await listBtn.click();
    await gridBtn.click();
    await expect(content).toHaveAttribute("data-view-mode", "grid");
    await expect(gridBtn).toHaveAttribute("aria-pressed", "true");
    const historyLengthAfter = await page.evaluate(() => window.history.length);
    expect(historyLengthAfter).toBe(historyLengthBefore);

    // Preference persists independently from priceDisplayMode after reload
    await page.getByTestId("price-display-selector").click();
    await page.getByTestId("price-mode-option-retail").click();
    const stored = await page.evaluate(() => ({
      view: localStorage.getItem("aparts.inventory.viewMode"),
      price: localStorage.getItem("aparts.inventory.priceDisplayMode"),
    }));
    expect(stored).toEqual({ view: "grid", price: "retail" });

    await page.reload();
    await expect(content).toHaveAttribute("data-view-mode", "grid");
    await expect(page.getByTestId("price-display-selector")).toHaveAttribute(
      "data-price-mode",
      "retail",
    );

    // Persists across navigating to another page and returning
    await page.goto("/more");
    await page.goto("/inventory");
    await expect(content).toHaveAttribute("data-view-mode", "grid");

    // Invalid stored value falls back safely to List View
    await page.evaluate(() =>
      localStorage.setItem("aparts.inventory.viewMode", "invalid-layout"),
    );
    await page.reload();
    await expect(content).toHaveAttribute("data-view-mode", "list");

    // Empty category state works consistently across both views
    await page.getByTestId("category-chip-others").click();
    await expect(page.getByTestId("inventory-empty-filtered")).toBeVisible();
    await gridBtn.click();
    await expect(page.getByTestId("inventory-empty-filtered")).toBeVisible();
    await listBtn.click();
  });

  test("preserves visible anchor product on view switch, orientation change, and return from Details/Photo Preview", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/inventory");

    // Scroll to a lower product (AP-1006 Washing Machine Drain Pump)
    const targetCard = page.getByTestId("product-card-AP-1006");
    await targetCard.scrollIntoViewIfNeeded();
    await page.waitForTimeout(120);

    // Capture which product is currently anchored near top beneath sticky search
    const anchorBefore = await page.evaluate(() => {
      const stickyBottom =
        document
          .querySelector("[data-testid='inventory-sticky-search']")
          ?.getBoundingClientRect().bottom ?? 0;
      const cards = Array.from(document.querySelectorAll("[data-product-sku]"));
      const firstVisible = cards.find(
        (el) => el.getBoundingClientRect().bottom > stickyBottom + 4,
      );
      return firstVisible?.getAttribute("data-product-sku") ?? null;
    });
    expect(anchorBefore).toBeTruthy();

    // Switch List -> Grid without Playwright auto-scrolling toolbar back to y=0:
    // anchored product must remain in viewport (not jump to Product 1!)
    await page.getByTestId("view-mode-grid").dispatchEvent("click");
    await page.waitForTimeout(150);
    const gridScroll = await page.evaluate(() => window.scrollY);
    expect(gridScroll).toBeGreaterThan(0);

    const anchorInGridViewport = await page.evaluate((sku) => {
      const el = document.querySelector(`[data-product-sku="${sku}"]`);
      if (!el) return false;
      const r = el.getBoundingClientRect();
      return r.bottom > 0 && r.top < window.innerHeight;
    }, anchorBefore);
    expect(
      anchorInGridViewport,
      `anchor ${anchorBefore} should stay visible in Grid View`,
    ).toBe(true);

    // Orientation change (portrait -> landscape -> portrait) preserves Grid View & avoids jumping to top
    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForTimeout(150);
    await expect(page.getByTestId("inventory-product-content")).toHaveAttribute(
      "data-view-mode",
      "grid",
    );
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(150);

    // Switch back Grid -> List without auto-scrolling toolbar: anchor stays visible
    await page.getByTestId("view-mode-list").dispatchEvent("click");
    await page.waitForTimeout(150);
    const anchorBackInList = await page.evaluate((sku) => {
      const el = document.querySelector(`[data-product-sku="${sku}"]`);
      if (!el) return false;
      const r = el.getBoundingClientRect();
      return r.bottom > 0 && r.top < window.innerHeight;
    }, anchorBefore);
    expect(
      anchorBackInList,
      `anchor ${anchorBefore} should stay visible back in List View`,
    ).toBe(true);

    // Verify full state preservation when switching & returning from Product Details:
    // category = Gas Stove, search = Burner, priceMode = wholesale, viewMode = grid
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.getByTestId("category-chip-gas-stove").click();
    await page.getByTestId("inventory-search-input").fill("Burner");
    await page.getByTestId("price-display-selector").click();
    await page.getByTestId("price-mode-option-wholesale").click();
    await page.getByTestId("view-mode-grid").click();

    await expect(page.getByTestId("inventory-product-content")).toHaveAttribute(
      "data-view-mode",
      "grid",
    );
    await expect(page.getByTestId("inventory-toolbar-heading")).toContainText(
      "Gas Stove (1)",
    );

    // Open photo preview & close: all state intact
    await page.getByTestId("product-grid-image-AP-1001").click();
    await expect(page.getByTestId("product-image-viewer")).toBeVisible();
    await page.goBack();
    await expect(page.getByTestId("product-image-viewer")).toBeHidden();
    await expect(page.getByTestId("inventory-product-content")).toHaveAttribute(
      "data-view-mode",
      "grid",
    );
    await expect(page.getByTestId("inventory-search-input")).toHaveValue(
      "Burner",
    );

    // Open Product Details & press Back: restores view, category, search, and priceMode
    await page.getByTestId("inventory-item-AP-1001").click();
    await expect(page).toHaveURL(/\/inventory\/AP-1001$/);
    await page.getByRole("button", { name: "Back" }).click();
    await expect(page).toHaveURL(/\/inventory$/);
    await expect(page.getByTestId("inventory-product-content")).toHaveAttribute(
      "data-view-mode",
      "grid",
    );
    await expect(page.getByTestId("inventory-search-input")).toHaveValue(
      "Burner",
    );
    await expect(page.getByTestId("inventory-toolbar-heading")).toContainText(
      "Gas Stove (1)",
    );
    await expect(page.getByTestId("price-display-selector")).toHaveAttribute(
      "data-price-mode",
      "wholesale",
    );

    // Stock-alerts URL filter preserved across view switch
    await page.goto("/inventory?filter=stock-alerts");
    await page.getByTestId("view-mode-list").click();
    await expect(page).toHaveURL(/filter=stock-alerts/);
    await expect(
      page.getByTestId("inventory-stock-alerts-banner"),
    ).toBeVisible();
    await page.getByTestId("view-mode-grid").click();
    await expect(page).toHaveURL(/filter=stock-alerts/);
    await expect(
      page.getByTestId("inventory-stock-alerts-banner"),
    ).toBeVisible();
  });

  test("handles blocked localStorage gracefully without crashing", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      Object.defineProperty(window, "localStorage", {
        value: {
          getItem: () => {
            throw new Error("Blocked");
          },
          setItem: () => {
            throw new Error("Blocked");
          },
          removeItem: () => {
            throw new Error("Blocked");
          },
          clear: () => {},
          key: () => null,
          length: 0,
        },
      });
    });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/inventory");
    // Blocked localStorage makes the remembered owner unavailable.
    await expect(page.getByTestId("login-page")).toBeVisible();
    await page.getByTestId("demo-owner-button").click();
    await expect(page.getByTestId("inventory-product-content")).toHaveAttribute(
      "data-view-mode",
      "list",
    );
    await page.getByTestId("view-mode-grid").click();
    await expect(page.getByTestId("inventory-product-content")).toHaveAttribute(
      "data-view-mode",
      "grid",
    );
  });
});
