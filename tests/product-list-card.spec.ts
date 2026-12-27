import { expect, test } from "@playwright/test";

const VIEWPORTS = [
  { width: 320, height: 740 },
  { width: 360, height: 800 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
  { width: 768, height: 1024 },
  { width: 1440, height: 900 },
];

test.describe("Phase 05.2 Product List Card", () => {
  test("displays complete spare-part card info, selling price edge cases, stock badges, and zero nested buttons", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/inventory");

    // 14 active cards rendered in list mode
    const cards = page.locator("article[data-testid^='product-card-']");
    await expect(cards).toHaveCount(14);

    // Counted healthy (24 pcs, green)
    const burner = page.getByTestId("product-card-AP-1001");
    await expect(burner).toContainText("Brass Gas Stove Burner – Large");
    await expect(burner.getByTestId("product-sku")).toHaveText("AP-1001");
    await expect(burner.getByTestId("product-category")).toHaveText(
      "Gas Stove",
    );
    await expect(burner.getByTestId("product-retail-price")).toHaveText("₹280");
    await expect(burner.getByTestId("product-wholesale-price")).toHaveText(
      "₹220",
    );
    await expect(burner.locator("[data-severity='in_stock']")).toHaveText(
      "24 pcs",
    );

    // Counted low singular (1 pc left, amber)
    const lighter = page.getByTestId("product-card-AP-1016");
    await expect(lighter.locator("[data-severity='low']")).toContainText(
      "1 pc left",
    );

    // Counted low plural (2 pcs left, amber) + exact prompt price example
    const gasket = page.getByTestId("product-card-AP-1002");
    await expect(gasket.getByTestId("product-retail-price")).toHaveText("₹120");
    await expect(gasket.getByTestId("product-wholesale-price")).toHaveText(
      "₹100",
    );
    await expect(gasket.locator("[data-severity='low']")).toContainText(
      "2 pcs left",
    );

    // Counted out of stock (Out of Stock, red)
    const compressor = page.getByTestId("product-card-AP-1004");
    await expect(
      compressor.locator("[data-severity='out_of_stock']"),
    ).toContainText("Out of Stock");

    // Manual levels (High green, Medium blue, Low amber, Very Low orange)
    await expect(
      page
        .getByTestId("product-card-AP-1005")
        .locator("[data-severity='in_stock']"),
    ).toContainText("High");
    await expect(
      page
        .getByTestId("product-card-AP-1008")
        .locator("[data-severity='medium']"),
    ).toContainText("Medium");
    await expect(
      page.getByTestId("product-card-AP-1014").locator("[data-severity='low']"),
    ).toContainText("Low");
    await expect(
      page
        .getByTestId("product-card-AP-1012")
        .locator("[data-severity='very_low']"),
    ).toContainText("Very Low");

    // Missing selling prices show "—", never ₹0
    await expect(
      page
        .getByTestId("product-card-AP-1005")
        .getByTestId("product-wholesale-price"),
    ).toHaveText("—");
    await expect(
      page
        .getByTestId("product-card-AP-1008")
        .getByTestId("product-retail-price"),
    ).toHaveText("—");

    // Both prices missing + unconfigured stock ("Stock not set", neutral grey)
    const bulb = page.getByTestId("product-card-AP-1015");
    await expect(bulb.getByTestId("product-retail-price")).toHaveText("—");
    await expect(bulb.getByTestId("product-wholesale-price")).toHaveText("—");
    await expect(bulb.locator("[data-severity='unset']")).toContainText(
      "Stock not set",
    );

    // Decimal prices
    const hose = page.getByTestId("product-card-AP-1014");
    await expect(hose.getByTestId("product-retail-price")).toHaveText(
      "₹100.50",
    );
    await expect(hose.getByTestId("product-wholesale-price")).toHaveText(
      "₹75.25",
    );

    // Purchase cost / profit must never be shown
    await expect(
      page.getByTestId("inventory-product-content"),
    ).not.toContainText(/cost|profit|margin/i);

    // Structure checks: 80x80 image, ≥44x44 disabled action button, NO nested buttons
    const structure = await page.evaluate(() => {
      const nestedButtons = document.querySelectorAll("button button").length;
      const sampleCard = document.querySelector(
        "[data-testid='product-card-AP-1002']",
      );
      const imageRect = sampleCard
        ?.querySelector("[data-testid='product-image-AP-1002']")
        ?.getBoundingClientRect();
      const actionBtn = sampleCard?.querySelector(
        "[data-testid='product-card-actions']",
      ) as HTMLButtonElement | null;
      const actionRect = actionBtn?.getBoundingClientRect();
      return {
        nestedButtons,
        imageWidth: imageRect ? Math.round(imageRect.width) : 0,
        imageHeight: imageRect ? Math.round(imageRect.height) : 0,
        actionDisabled: actionBtn?.disabled ?? false,
        actionWidth: actionRect ? Math.round(actionRect.width) : 0,
        actionHeight: actionRect ? Math.round(actionRect.height) : 0,
      };
    });

    expect(structure.nestedButtons).toBe(0);
    expect(structure.imageWidth).toBe(80);
    expect(structure.imageHeight).toBe(80);
    expect(structure.actionDisabled).toBe(false);
    expect(structure.actionWidth).toBeGreaterThanOrEqual(44);
    expect(structure.actionHeight).toBeGreaterThanOrEqual(44);
  });

  test("navigates to product details on card tap, keeps image/action clicks independent, and restores scroll position", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/inventory");

    // Tapping independent thumbnail opens photo viewer without navigating to product details
    await page.getByTestId("product-image-AP-1001").click();
    await expect(page.getByTestId("product-image-viewer")).toBeVisible();
    await expect(page).toHaveURL(/\/inventory$/);
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("product-image-viewer")).toBeHidden();
    await expect(page).toHaveURL(/\/inventory$/);

    // Scroll down to a lower card (Washing Machine Drain Pump, AP-1006)
    const targetCard = page.getByTestId("inventory-item-AP-1006");
    await targetCard.scrollIntoViewIfNeeded();
    await page.waitForTimeout(100);
    const savedScroll = await page.evaluate(() => window.scrollY);
    expect(savedScroll).toBeGreaterThan(200);

    // Sticky search bar must stay strictly above scrolled cards (thumbnails/actions)
    const stickySearchOnTop = await page.evaluate(() => {
      const search = document.querySelector(
        "[data-testid='inventory-sticky-search']",
      );
      if (!search) return false;
      const rect = search.getBoundingClientRect();
      const topEl = document.elementFromPoint(
        rect.left + rect.width * 0.2,
        rect.top + rect.height / 2,
      );
      return topEl !== null && search.contains(topEl);
    });
    expect(stickySearchOnTop).toBe(true);

    await targetCard.click();
    await expect(page).toHaveURL(/\/inventory\/AP-1006$/);
    await expect(page.getByTestId("product-detail-title")).toHaveText(
      "Washing Machine Drain Pump",
    );

    await page.getByRole("button", { name: "Back" }).click();
    await expect(page).toHaveURL(/\/inventory$/);
    await page.waitForTimeout(150);

    const restoredScroll = await page.evaluate(() => window.scrollY);
    expect(
      Math.abs(restoredScroll - savedScroll),
      `saved=${savedScroll} restored=${restoredScroll}`,
    ).toBeLessThanOrEqual(4);
  });

  test("avoids overflow, text/button overlap, and displays at least 3 complete cards on mobile across 6 viewports", async ({
    page,
  }) => {
    for (const vp of VIEWPORTS) {
      await page.setViewportSize(vp);
      await page.goto("/inventory");
      await expect(page.getByTestId("product-card-AP-1002")).toBeVisible();

      const audit = await page.evaluate(() => {
        const overflow =
          document.documentElement.scrollWidth - window.innerWidth;
        const cards = Array.from(
          document.querySelectorAll("article[data-testid^='product-card-']"),
        );

        let nameActionOverlap = false;
        let priceOverlap = false;
        let badgeOverlap = false;
        const heights: number[] = [];

        for (const card of cards) {
          heights.push(card.getBoundingClientRect().height);
          const mainBtn = card
            .querySelector("[data-card-main='true']")
            ?.getBoundingClientRect();
          const actionBtn = card
            .querySelector("[data-testid='product-card-actions']")
            ?.getBoundingClientRect();
          if (mainBtn && actionBtn && mainBtn.right > actionBtn.left + 1) {
            nameActionOverlap = true;
          }

          const retail = card
            .querySelector("[data-testid='product-retail-price']")
            ?.getBoundingClientRect();
          const wholesale = card
            .querySelector("[data-testid='product-wholesale-price']")
            ?.getBoundingClientRect();
          if (retail && wholesale) {
            const sameRow = Math.abs(retail.top - wholesale.top) < 8;
            if (sameRow && retail.right > wholesale.left + 1) {
              priceOverlap = true;
            }
          }

          const category = card
            .querySelector("[data-testid='product-category']")
            ?.getBoundingClientRect();
          const badge = card
            .querySelector("[data-severity]")
            ?.getBoundingClientRect();
          if (category && badge && category.right > badge.left + 1) {
            badgeOverlap = true;
          }
        }

        // Check card spacing (10px gap)
        let cardGap = 0;
        if (cards.length >= 2) {
          cardGap = Math.round(
            cards[1].getBoundingClientRect().top -
              cards[0].getBoundingClientRect().bottom,
          );
        }

        // Available content area height when scrolled with sticky search bar
        const bottomNav = document.querySelector("nav[aria-label='Primary']");
        const bottomNavH = bottomNav
          ? bottomNav.getBoundingClientRect().height
          : 0;
        const stickySearch = document.querySelector(
          "[data-testid='inventory-sticky-search']",
        );
        const topChromeBottom = stickySearch
          ? 60 + stickySearch.getBoundingClientRect().height
          : 60;
        const availableH = window.innerHeight - topChromeBottom - bottomNavH;
        const avgCardH =
          heights.reduce((sum, h) => sum + h, 0) / Math.max(1, heights.length);
        const cardsPerViewport = Math.floor(
          (availableH + cardGap) / (avgCardH + cardGap),
        );

        return {
          overflow,
          nameActionOverlap,
          priceOverlap,
          badgeOverlap,
          cardGap,
          avgCardH: Math.round(avgCardH),
          cardsPerViewport,
        };
      });

      expect(audit.overflow, `overflow at ${vp.width}px`).toBeLessThanOrEqual(
        0,
      );
      expect(
        audit.nameActionOverlap,
        `name/action overlap at ${vp.width}px`,
      ).toBe(false);
      expect(audit.priceOverlap, `price overlap at ${vp.width}px`).toBe(false);
      expect(audit.badgeOverlap, `badge overlap at ${vp.width}px`).toBe(false);
      expect(audit.cardGap, `card gap at ${vp.width}px`).toBe(10);
      if (vp.width <= 430) {
        expect(
          audit.cardsPerViewport,
          `visible cards at ${vp.width}×${vp.height} (avgCardH=${audit.avgCardH})`,
        ).toBeGreaterThanOrEqual(3);
      }
    }
  });
});
