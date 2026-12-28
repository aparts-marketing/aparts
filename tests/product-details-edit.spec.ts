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

test.describe("Edit Product Screen — Isolated Preview", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(`${PREVIEW_URL}?sku=AP-1001`);
    await page.evaluate(() => {
      window.localStorage.removeItem("aparts.preview.product-details.v1");
    });
    await page.reload();
  });

  test("pre-fills product, validates duplicate name, guards category change, edits & saves, and persists across reload", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });

    // Open Edit Product from Product Details header
    await page.getByTestId("pd-edit-header-button").click();
    await expect(page.getByTestId("edit-product-screen")).toBeVisible();
    await expect(page.getByTestId("edit-name-input")).toHaveValue(
      "Brass Gas Stove Burner – Large",
    );
    await expect(page.getByTestId("edit-save-button")).toBeDisabled();

    // Exact duplicate name blocks Save Changes
    await page.getByTestId("edit-name-input").fill("Pressure Cooker Gasket 5L");
    await expect(page.getByTestId("edit-save-button")).toBeDisabled();
    await expect(page.getByTestId("edit-product-screen")).toContainText(
      "already exists",
    );

    // Valid edit + category change confirmation (cancel keeps category)
    await page
      .getByTestId("edit-name-input")
      .fill("Brass Gas Stove Burner – Heavy Duty");
    await page.getByTestId("edit-category-select").selectOption("refrigerator");
    await expect(page.getByTestId("category-change-dialog")).toBeVisible();
    await page.getByTestId("category-change-keep").click();
    await expect(page.getByTestId("edit-category-select")).toHaveValue(
      "gas-stove",
    );

    // Reorder photo: set photo 2 as Main
    await page.getByTestId("edit-photo-set-main-1").click();

    // Save Changes -> returns to Product Details with updated info & success toast
    await expect(page.getByTestId("edit-save-button")).toBeEnabled();
    await page.getByTestId("edit-save-button").click();
    await expect(page.getByTestId("product-details-screen")).toBeVisible();
    await expect(page.getByTestId("preview-toast")).toContainText(
      "Product updated successfully",
    );
    await expect(page.getByTestId("pd-product-name")).toHaveText(
      "Brass Gas Stove Burner – Heavy Duty",
    );
    await expect(page.getByTestId("pd-product-sku")).toHaveText("AP-1001");

    // Persistence across reload
    await page.reload();
    await expect(page.getByTestId("pd-product-name")).toHaveText(
      "Brass Gas Stove Burner – Heavy Duty",
    );
    await expect(page.getByTestId("pd-product-sku")).toHaveText("AP-1001");
  });

  test("protects unsaved changes, recovers cleanly from simulated save error, and enforces employee hidden-field preservation", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });

    // Open Edit -> modify -> Cancel -> Discard dialog -> Continue Editing keeps edit -> Discard restores original
    await page.getByTestId("pd-edit-header-button").click();
    await page.getByTestId("edit-name-input").fill("Temporary Edit");
    await page.getByTestId("edit-cancel-button").click();
    await expect(page.getByTestId("discard-changes-dialog")).toBeVisible();
    await page.getByTestId("discard-dialog-continue").click();
    await expect(page.getByTestId("edit-name-input")).toHaveValue(
      "Temporary Edit",
    );

    // Simulated save error keeps edits on screen
    await page.getByTestId("preview-simulate-save-error").check();
    await page.getByTestId("edit-save-button").click();
    await expect(page.getByTestId("edit-save-error")).toBeVisible();
    await expect(page.getByTestId("edit-name-input")).toHaveValue(
      "Temporary Edit",
    );

    // Clear simulated save error before leaving edit mode
    await page.getByTestId("preview-simulate-save-error").uncheck();

    // Discard restores original name
    await page.getByTestId("edit-cancel-button").click();
    await page.getByTestId("discard-dialog-confirm").click();
    await expect(page.getByTestId("pd-product-name")).toHaveText(
      "Brass Gas Stove Burner – Large",
    );

    // Employee edits Retail Price -> hidden Owner Purchase Price & Notes remain preserved!
    await page.getByTestId("preview-role-admin").click();
    await page.getByTestId("pd-edit-header-button").click();
    await expect(page.getByTestId("edit-purchase-price-input")).toHaveCount(0);
    await expect(page.getByTestId("edit-internal-notes-input")).toHaveCount(0);
    await page.getByTestId("edit-retail-price-input").fill("299");
    await page.getByTestId("edit-save-button").click();
    await expect(page.getByTestId("pd-retail-price")).toHaveText("₹299");

    // Switch back to Owner -> Purchase Price ₹175 and Owner Notes still intact!
    await page.getByTestId("preview-role-owner").click();
    await expect(page.getByTestId("pd-purchase-price")).toHaveText("₹175");
    await expect(page.getByTestId("pd-owner-notes")).toBeVisible();
  });

  test("renders Edit Product cleanly with zero horizontal overflow across 320px to 1440px", async ({
    page,
  }) => {
    await page.getByTestId("pd-edit-header-button").click();
    await expect(page.getByTestId("edit-product-screen")).toBeVisible();

    for (const vp of VIEWPORTS) {
      await page.setViewportSize(vp);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1,
      );
      expect(overflow, `Edit overflow at ${vp.width}x${vp.height}`).toBe(false);
    }
  });
});
