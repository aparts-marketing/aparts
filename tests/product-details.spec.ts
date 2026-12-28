import { expect, test } from "@playwright/test";

const PREVIEW_URL =
  process.env.PD_PREVIEW_URL ??
  "http://127.0.0.1:5194/product-details-preview.html";
const VIEWPORTS = [
  { width: 320, height: 568 },
  { width: 360, height: 800 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1440, height: 900 },
];

test.describe("Product Details Screen — Isolated Preview", () => {
  test("renders product header, multi-image gallery, fullscreen viewer, specs, metadata, and Back notice", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${PREVIEW_URL}?sku=AP-1001`);

    await expect(page.getByTestId("pd-product-name")).toHaveText(
      "Brass Gas Stove Burner – Large",
    );
    await expect(page.getByTestId("pd-product-sku")).toHaveText("AP-1001");
    await expect(page.getByTestId("pd-product-category")).toHaveText(
      "Gas Stove / Burner",
    );
    await expect(page.getByTestId("pd-product-brand")).toHaveText(
      "Universal Brass",
    );
    await expect(page.getByTestId("pd-product-status")).toHaveText("Active");

    // Image gallery counter & thumbnail switching
    await expect(page.getByTestId("pd-image-counter")).toHaveText("1 / 5");
    await page.getByTestId("pd-thumb-1").click();
    await expect(page.getByTestId("pd-image-counter")).toHaveText("2 / 5");
    await page.getByTestId("pd-gallery-next").click();
    await expect(page.getByTestId("pd-image-counter")).toHaveText("3 / 5");

    // Open reused fullscreen ProductImageViewer and close with Escape
    await page.getByTestId("pd-primary-image-button").click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);

    // Owner pricing & margin
    await expect(page.getByTestId("pd-retail-price")).toHaveText("₹280");
    await expect(page.getByTestId("pd-wholesale-price")).toHaveText("₹220");
    await expect(page.getByTestId("pd-purchase-price")).toHaveText("₹175");
    await expect(page.getByTestId("pd-retail-margin")).toContainText("₹105");
    await expect(page.getByTestId("pd-owner-notes")).toBeVisible();

    // Specs & Metadata
    await expect(page.getByTestId("pd-specifications-card")).toContainText(
      "BR-L88",
    );
    await expect(page.getByTestId("pd-meta-reference")).toHaveText(
      "REF-AP-1001",
    );

    // Deferred placeholder action never simulates success
    await page.getByTestId("pd-action-new_purchase").click();
    await expect(page.getByTestId("pd-placeholder-dialog")).toContainText(
      "coming soon",
    );
    await page.getByRole("button", { name: "OK" }).click();

    // Back button triggers callback
    await page.getByTestId("pd-back-button").click();
    await expect(page.getByTestId("preview-back-notice")).toBeVisible();
  });

  test("enforces Employee privacy, Price Display Modes, and masking", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`${PREVIEW_URL}?sku=AP-1001`);

    // Switch to Employee -> purchase price, profit margins, owner notes, and owner-only actions MUST be absent
    await page.getByTestId("preview-role-admin").click();
    await expect(page.getByTestId("pd-purchase-price")).toHaveCount(0);
    await expect(page.getByTestId("pd-retail-margin")).toHaveCount(0);
    await expect(page.getByTestId("pd-wholesale-margin")).toHaveCount(0);
    await expect(page.getByTestId("pd-owner-notes")).toHaveCount(0);
    await expect(page.getByTestId("pd-action-new_purchase")).toHaveCount(0);
    await expect(page.getByTestId("pd-action-archive_restore")).toHaveCount(0);
    await expect(page.getByTestId("product-details-screen")).not.toContainText(
      "₹175",
    );

    // Retail Only price mode
    await page.getByTestId("preview-price-mode-select").selectOption("retail");
    await expect(page.getByTestId("pd-retail-price")).toBeVisible();
    await expect(page.getByTestId("pd-wholesale-price")).toHaveCount(0);

    // Hide Prices mode
    await page.getByTestId("preview-price-mode-select").selectOption("hidden");
    await expect(page.getByTestId("pd-prices-hidden-notice")).toBeVisible();

    // Privacy masking on Owner
    await page.getByTestId("preview-role-owner").click();
    await page.getByTestId("preview-price-mode-select").selectOption("both");
    await page.getByTestId("preview-privacy-toggle").click();
    await expect(page.getByTestId("pd-retail-price")).toHaveText("₹••••");
    await expect(page.getByTestId("pd-purchase-price")).toHaveText("₹••••");
  });

  test("handles stock states, missing photo, genuine ₹0 vs Not set, archived, loading, error, and not-found states", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });

    // Negative stock review warning (AP-9901)
    await page.goto(`${PREVIEW_URL}?sku=AP-9901`);
    await expect(page.getByTestId("pd-negative-stock-warning")).toBeVisible();
    await expect(page.getByTestId("pd-stock-available-qty")).toHaveText(
      "-2 pcs",
    );
    await expect(page.getByTestId("pd-action-add_to_bill")).toBeDisabled();

    // Missing photo + manual Out of Stock + genuine ₹0 vs Not set (AP-9902)
    await page.getByTestId("preview-product-select").selectOption("AP-9902");
    await expect(page.getByTestId("pd-missing-photo-fallback")).toBeVisible();
    await expect(page.getByTestId("pd-stock-available-qty")).toHaveCount(0);
    await expect(page.getByTestId("pd-retail-price")).toHaveText("₹0");
    await expect(page.getByTestId("pd-wholesale-price")).toHaveText("Not set");

    // Archived product (AP-1010)
    await page.getByTestId("preview-product-select").selectOption("AP-1010");
    await expect(page.getByTestId("pd-product-status")).toHaveText("Archived");
    await expect(page.getByTestId("pd-action-archive_restore")).toContainText(
      "Restore Product",
    );

    // Loading / Error / Not Found states
    await page.getByTestId("preview-state-select").selectOption("loading");
    await expect(page.getByTestId("pd-loading-state")).toBeVisible();

    await page.getByTestId("preview-state-select").selectOption("error");
    await expect(page.getByTestId("pd-error-state")).toBeVisible();
    await page.getByRole("button", { name: "Retry" }).click();
    await expect(page.getByTestId("product-details-screen")).toBeVisible();

    await page.getByTestId("preview-state-select").selectOption("not_found");
    await expect(page.getByTestId("pd-not-found-state")).toBeVisible();
  });

  test("renders cleanly with zero horizontal overflow at 320, 360, 390, 768, 1024, and 1440px", async ({
    page,
  }) => {
    await page.goto(`${PREVIEW_URL}?sku=AP-1001`);
    await expect(page.getByTestId("product-details-screen")).toBeVisible();

    for (const vp of VIEWPORTS) {
      await page.setViewportSize(vp);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1,
      );
      expect(overflow, `Overflow at ${vp.width}x${vp.height}`).toBe(false);
    }
  });
});
