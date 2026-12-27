import { expect, test } from "@playwright/test";

const VIEWPORTS = [
  { width: 320, height: 740, expectedCols: 2 },
  { width: 360, height: 800, expectedCols: 2 },
  { width: 390, height: 844, expectedCols: 2 },
  { width: 430, height: 932, expectedCols: 2 },
  { width: 768, height: 1024, expectedCols: 3 },
  { width: 1024, height: 768, expectedCols: 4 },
  { width: 1440, height: 900, expectedCols: 5 },
];

test.describe("Phase 05.3 Product Grid View", () => {
  test("switches cleanly between List and Grid View while preserving category, search, stock-alerts filters, and navigation", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/inventory");

    // Default is List View
    await expect(page.getByTestId("inventory-product-content")).toHaveAttribute(
      "data-view-mode",
      "list",
    );

    // Filter by Washing Machine before switching to Grid View
    await page.getByTestId("category-chip-washing-machine").click();
    await expect(page.getByTestId("inventory-toolbar-heading")).toContainText(
      "Washing Machine (3)",
    );

    // Switch to Grid View — preserves active category
    await page.getByTestId("view-mode-grid").click();
    await expect(page.getByTestId("inventory-product-content")).toHaveAttribute(
      "data-view-mode",
      "grid",
    );
    await expect(
      page.locator("article[data-testid^='product-grid-card-']"),
    ).toHaveCount(3);
    await expect(page.getByTestId("inventory-toolbar-heading")).toContainText(
      "Washing Machine (3)",
    );

    // Search inside Grid View
    await page.getByTestId("inventory-search-input").fill("hose");
    await expect(
      page.locator("article[data-testid^='product-grid-card-']"),
    ).toHaveCount(1);
    const hose = page.getByTestId("product-grid-card-AP-1014");
    await expect(hose).toContainText("Washing Machine Drain Hose");
    await expect(hose.getByTestId("product-sku")).toHaveText("AP-1014");
    await expect(hose.getByTestId("product-retail-price")).toHaveText(
      "₹100.50",
    );
    await expect(hose.getByTestId("product-wholesale-price")).toHaveText(
      "₹75.25",
    );
    await expect(hose.locator("[data-severity='low']")).toContainText("Low");

    // Switch back to List View — preserves category & search
    await page.getByTestId("view-mode-list").click();
    await expect(page.getByTestId("inventory-product-content")).toHaveAttribute(
      "data-view-mode",
      "list",
    );
    await expect(
      page.locator("article[data-testid^='product-card-']"),
    ).toHaveCount(1);

    // Clear search & category, return to Grid View, check all 14 cards & details navigation
    await page.getByRole("button", { name: "Clear search" }).click();
    await page.getByTestId("category-chip-all").click();
    await page.getByTestId("view-mode-grid").click();
    await expect(
      page.locator("article[data-testid^='product-grid-card-']"),
    ).toHaveCount(14);

    // Missing prices & unconfigured stock badges match List View
    const bulb = page.getByTestId("product-grid-card-AP-1015");
    await expect(bulb.getByTestId("product-retail-price")).toHaveText("—");
    await expect(bulb.getByTestId("product-wholesale-price")).toHaveText("—");
    await expect(bulb.locator("[data-severity='unset']")).toContainText(
      "Stock not set",
    );

    const compressor = page.getByTestId("product-grid-card-AP-1004");
    await expect(
      compressor.locator("[data-severity='out_of_stock']"),
    ).toContainText("Out of Stock");

    const knob = page.getByTestId("product-grid-card-AP-1012");
    await expect(knob.locator("[data-severity='very_low']")).toContainText(
      "Very Low",
    );

    // No purchase cost/profit or e-commerce clutter
    await expect(
      page.getByTestId("inventory-product-content"),
    ).not.toContainText(/cost|profit|margin|buy now|add to cart|wishlist/i);

    // Image area is independent from card tap action; zero nested buttons
    const nestedButtons = await page.evaluate(
      () => document.querySelectorAll("button button").length,
    );
    expect(nestedButtons).toBe(0);

    await page.getByTestId("product-grid-image-AP-1002").click();
    await expect(page.getByTestId("product-image-viewer")).toBeVisible();
    await expect(page).toHaveURL(/\/inventory$/);
    await page.getByTestId("image-viewer-close").click();
    await expect(page.getByTestId("product-image-viewer")).toBeHidden();
    await expect(page).toHaveURL(/\/inventory$/);

    // Tapping card opens Product Details placeholder
    await page.getByTestId("inventory-item-AP-1002").click();
    await expect(page).toHaveURL(/\/inventory\/AP-1002$/);
    await expect(page.getByTestId("product-detail-title")).toHaveText(
      "Pressure Cooker Gasket 5L",
    );

    // Stock alerts query param works cleanly with Grid View too
    await page.goto("/inventory?filter=stock-alerts");
    await page.getByTestId("view-mode-grid").click();
    await expect(
      page.locator("article[data-testid^='product-grid-card-']"),
    ).toHaveCount(8);
  });

  test("renders expected responsive column counts, 1:1 photos, equal row heights, and zero overflow across all 7 viewports", async ({
    page,
  }) => {
    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/inventory");
      await page.getByTestId("view-mode-grid").click();
      await expect(page.getByTestId("product-grid-card-AP-1002")).toBeVisible();

      const audit = await page.evaluate(() => {
        const overflow =
          document.documentElement.scrollWidth - window.innerWidth;
        const grid = document.querySelector(
          "[data-testid='inventory-product-content']",
        );
        const gridCols = grid
          ? getComputedStyle(grid).gridTemplateColumns.split(" ").length
          : 0;
        const cards = Array.from(
          document.querySelectorAll(
            "article[data-testid^='product-grid-card-']",
          ),
        );

        // Check first-row height equality & 1:1 photo aspect ratio
        const firstRowTop = cards[0]?.getBoundingClientRect().top ?? 0;
        const firstRowCards = cards.filter(
          (c) => Math.abs(c.getBoundingClientRect().top - firstRowTop) < 2,
        );
        const heights = firstRowCards.map((c) =>
          Math.round(c.getBoundingClientRect().height),
        );
        const heightSpread =
          heights.length > 0 ? Math.max(...heights) - Math.min(...heights) : 0;

        let nonSquareImage = false;
        let priceOverflow = false;
        let badClipping = false;

        for (const card of cards) {
          const imgWrap = card
            .querySelector("[data-testid^='product-grid-image-']")
            ?.getBoundingClientRect();
          if (imgWrap && Math.abs(imgWrap.width - imgWrap.height) > 2) {
            nonSquareImage = true;
          }

          const cardRect = card.getBoundingClientRect();
          const retail = card
            .querySelector("[data-testid='product-retail-price']")
            ?.getBoundingClientRect();
          const wholesale = card
            .querySelector("[data-testid='product-wholesale-price']")
            ?.getBoundingClientRect();
          if (retail && retail.right > cardRect.right + 1) priceOverflow = true;
          if (wholesale && wholesale.right > cardRect.right + 1)
            priceOverflow = true;

          const badge = card
            .querySelector("[data-severity]")
            ?.getBoundingClientRect();
          if (badge && badge.right > cardRect.right + 1) badClipping = true;

          const nameEl = card.querySelector("[data-card-main='true'] > span");
          if (nameEl) {
            const nameStyle = getComputedStyle(nameEl);
            const lh = parseFloat(nameStyle.lineHeight) || 20;
            if (nameEl.getBoundingClientRect().height > lh * 2 + 2) {
              badClipping = true;
            }
          }
        }

        // Verify sticky search stays above scrolled grid cards
        window.scrollTo({ top: 450, behavior: "instant" });
        const search = document.querySelector(
          "[data-testid='inventory-sticky-search']",
        );
        let stickyOnTop = true;
        if (search) {
          const sRect = search.getBoundingClientRect();
          const el = document.elementFromPoint(
            sRect.left + sRect.width * 0.25,
            sRect.top + sRect.height / 2,
          );
          stickyOnTop = el !== null && search.contains(el);
        }

        return {
          overflow,
          gridCols,
          heightSpread,
          nonSquareImage,
          priceOverflow,
          badClipping,
          stickyOnTop,
          cardWidth: Math.round(cards[0]?.getBoundingClientRect().width ?? 0),
        };
      });

      expect(audit.overflow, `overflow at ${vp.width}px`).toBeLessThanOrEqual(
        0,
      );
      expect(audit.gridCols, `columns at ${vp.width}px`).toBe(vp.expectedCols);
      expect(
        audit.heightSpread,
        `first-row height spread at ${vp.width}px`,
      ).toBeLessThanOrEqual(1);
      expect(audit.nonSquareImage, `1:1 image ratio at ${vp.width}px`).toBe(
        false,
      );
      expect(audit.priceOverflow, `price overflow at ${vp.width}px`).toBe(
        false,
      );
      expect(audit.badClipping, `badge clipping at ${vp.width}px`).toBe(false);
      expect(audit.stickyOnTop, `sticky search z-index at ${vp.width}px`).toBe(
        true,
      );
    }
  });
});
