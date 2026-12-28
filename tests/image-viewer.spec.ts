import { expect, test } from "@playwright/test";

test.describe("Phase 05.4 Product Photos & Image Preview", () => {
  test("opens customer-safe multi-photo viewer from List View, supports zoom/immersive/navigation, and restores state & focus on Back", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/inventory");

    // Apply category & search filters first to verify full state preservation on close
    await page.getByTestId("category-chip-gas-stove").click();
    await page.getByTestId("inventory-search-input").fill("burner");
    await expect(
      page.locator("article[data-testid^='product-card-']"),
    ).toHaveCount(1);

    const thumbBtn = page.getByTestId("product-image-AP-1001");
    await thumbBtn.click();

    const viewer = page.getByTestId("product-image-viewer");
    await expect(viewer).toBeVisible();
    await expect(page).toHaveURL(/\/inventory$/);

    // Multi-photo counter, prev/next, thumbnail strip visible (5 burner views)
    await expect(page.getByTestId("image-viewer-counter")).toHaveText("1 / 5");
    await expect(page.getByTestId("image-viewer-thumbnails")).toBeVisible();
    await expect(page.locator("[data-testid^='viewer-thumb-']")).toHaveCount(5);

    // Customer-safe privacy: ONLY name & SKU, NEVER prices/stock/supplier/profit/edit/delete
    await expect(page.getByTestId("image-viewer-product-name")).toHaveText(
      "Brass Gas Stove Burner – Large",
    );
    await expect(page.getByTestId("image-viewer-sku")).toHaveText("AP-1001");
    const viewerText = await viewer.innerText();
    expect(viewerText).not.toMatch(
      /₹|retail|wholesale|cost|profit|stock|pcs|supplier|edit|delete/i,
    );

    // Close button minimum 44×44px target
    const closeBox = await page.getByTestId("image-viewer-close").boundingBox();
    expect(closeBox?.width).toBeGreaterThanOrEqual(44);
    expect(closeBox?.height).toBeGreaterThanOrEqual(44);

    // Double-tap zooms from 1x -> 2.5x -> 1x
    const stage = page.getByTestId("image-viewer-stage");
    const box = await stage.boundingBox();
    const cx = box!.x + box!.width / 2;
    const cy = box!.y + box!.height / 2;
    await page.mouse.click(cx, cy);
    await page.waitForTimeout(80);
    await page.mouse.click(cx, cy);
    await expect(stage).toHaveAttribute("data-scale", "2.50");

    // Pan while zoomed using drag
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx - 80, cy - 40, { steps: 5 });
    await page.mouse.up();
    await expect(stage).toHaveAttribute("data-scale", "2.50");

    // Switching photo via thumbnail button resets zoom to 1x
    await page.getByTestId("viewer-thumb-1").click();
    await expect(page.getByTestId("image-viewer-counter")).toHaveText("2 / 5");
    await expect(stage).toHaveAttribute("data-scale", "1.00");

    // Thumbnail tap jumps directly to photo 4
    await page.getByTestId("viewer-thumb-3").click();
    await expect(page.getByTestId("image-viewer-counter")).toHaveText("4 / 5");

    // Single tap toggles immersive mode off and back on
    await page.mouse.click(cx, cy);
    await page.waitForTimeout(320);
    await expect(viewer).toHaveAttribute("data-chrome-visible", "false");
    await page.mouse.click(cx, cy);
    await page.waitForTimeout(320);
    await expect(viewer).toHaveAttribute("data-chrome-visible", "true");

    // Browser / Android Back closes viewer only, preserving category/search/focus
    await page.goBack();
    await expect(viewer).toBeHidden();
    await expect(page).toHaveURL(/\/inventory$/);
    await expect(page.getByTestId("inventory-search-input")).toHaveValue(
      "burner",
    );
    await expect(page.getByTestId("category-chip-gas-stove")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(thumbBtn).toBeFocused();
  });

  test("opens from Grid View and Product Details, hides gallery chrome for single photos, and preserves Grid mode & scroll", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/inventory");
    await page.getByTestId("view-mode-grid").click();

    // Open 3-photo Pressure Cooker Gasket from Grid View
    const gasketThumb = page.getByTestId("product-grid-image-AP-1002");
    await gasketThumb.scrollIntoViewIfNeeded();
    await page.waitForTimeout(100);
    const savedScroll = await page.evaluate(() => window.scrollY);
    await gasketThumb.click();

    await expect(page.getByTestId("product-image-viewer")).toBeVisible();
    await expect(page.getByTestId("image-viewer-counter")).toHaveText("1 / 3");
    await page.keyboard.press("ArrowRight");
    await expect(page.getByTestId("image-viewer-counter")).toHaveText("2 / 3");
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("product-image-viewer")).toBeHidden();

    // Grid View & scroll position preserved
    await expect(page.getByTestId("inventory-product-content")).toHaveAttribute(
      "data-view-mode",
      "grid",
    );
    const afterScroll = await page.evaluate(() => window.scrollY);
    expect(Math.abs(afterScroll - savedScroll)).toBeLessThanOrEqual(4);

    // Open single-photo portrait product (AP-1016) — no counter/strip/arrows
    await page.getByTestId("product-grid-image-AP-1016").click();
    await expect(page.getByTestId("product-image-viewer")).toBeVisible();
    await expect(page.getByTestId("image-viewer-counter")).toHaveCount(0);
    await expect(page.getByTestId("image-viewer-thumbnails")).toHaveCount(0);
    await expect(page.getByTestId("image-viewer-prev")).toHaveCount(0);
    await expect(page.getByTestId("image-viewer-next")).toHaveCount(0);
    await page.getByTestId("image-viewer-close").click();
    await expect(page.getByTestId("product-image-viewer")).toBeHidden();

    // Open from Product Details placeholder (AP-1004 square photo)
    await page.goto("/inventory/AP-1004");
    await page.getByTestId("pd-primary-image-button").click();
    await expect(page.getByTestId("product-image-viewer")).toBeVisible();
    await expect(page.getByTestId("image-viewer-product-name")).toHaveText(
      "Refrigerator Compressor",
    );
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("product-image-viewer")).toBeHidden();
  });

  test("handles single and multi-photo load failures gracefully with Retry and navigation", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/inventory");

    // AP-1015 has a single intentionally failing preview photo
    await page.getByTestId("product-image-AP-1015").click();
    await expect(page.getByTestId("image-viewer-error")).toBeVisible();
    await expect(page.getByTestId("image-viewer-error")).toContainText(
      "Unable to load photo",
    );
    await expect(page.getByTestId("image-viewer-retry")).toBeVisible();
    await page.getByTestId("image-viewer-retry").click();
    await expect(page.getByTestId("image-viewer-error")).toBeVisible();
    await page.getByTestId("image-viewer-close").click();
    await expect(page.getByTestId("product-image-viewer")).toBeHidden();

    // AP-1007 has photo 1 valid + photo 2 failing — user can navigate back
    await page.getByTestId("product-image-AP-1007").click();
    await expect(page.getByTestId("image-viewer-counter")).toHaveText("1 / 2");
    await expect(page.getByTestId("image-viewer-photo")).toBeVisible();
    await page.getByTestId("viewer-thumb-1").click();
    await expect(page.getByTestId("image-viewer-counter")).toHaveText("2 / 2");
    await expect(page.getByTestId("image-viewer-error")).toBeVisible();
    await page.getByTestId("viewer-thumb-0").click();
    await expect(page.getByTestId("image-viewer-counter")).toHaveText("1 / 2");
    await expect(page.getByTestId("image-viewer-photo")).toBeVisible();
    await page.getByTestId("image-viewer-close").click();
  });

  test("supports desktop zoom buttons & mouse wheel zoom and avoids overflow across portrait, landscape, tablet, and desktop", async ({
    page,
  }) => {
    const viewports = [
      { width: 390, height: 844 }, // mobile portrait
      { width: 844, height: 390 }, // mobile landscape
      { width: 768, height: 1024 }, // tablet
      { width: 1440, height: 900 }, // desktop
    ];

    for (const vp of viewports) {
      await page.setViewportSize(vp);
      await page.goto("/inventory");
      await page.getByTestId("product-image-AP-1001").click();
      await expect(page.getByTestId("product-image-viewer")).toBeVisible();

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(
        overflow,
        `overflow at ${vp.width}×${vp.height}`,
      ).toBeLessThanOrEqual(0);

      if (vp.width >= 1024) {
        const stage = page.getByTestId("image-viewer-stage");
        await page.getByTestId("image-viewer-next").click();
        await expect(page.getByTestId("image-viewer-counter")).toHaveText(
          "2 / 5",
        );
        await page.getByTestId("image-viewer-prev").click();
        await expect(page.getByTestId("image-viewer-counter")).toHaveText(
          "1 / 5",
        );
        await page.getByTestId("image-viewer-zoom-in").click();
        await expect(stage).toHaveAttribute("data-scale", "1.50");
        await page.getByTestId("image-viewer-zoom-out").click();
        await expect(stage).toHaveAttribute("data-scale", "1.00");
        // Mouse wheel zoom
        const box = await stage.boundingBox();
        await page.mouse.move(
          box!.x + box!.width / 2,
          box!.y + box!.height / 2,
        );
        await page.mouse.wheel(0, -120);
        const scaleAfterWheel = Number(await stage.getAttribute("data-scale"));
        expect(scaleAfterWheel).toBeGreaterThan(1);
        await page.getByTestId("image-viewer-zoom-reset").click();
        await expect(stage).toHaveAttribute("data-scale", "1.00");
      }

      await page.keyboard.press("Escape");
      await expect(page.getByTestId("product-image-viewer")).toBeHidden();
    }
  });
});
