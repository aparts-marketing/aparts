import { expect, test } from "@playwright/test";

test.describe("Phase 07.4 — Product Pricing & Dynamic Specifications", () => {
  test("validates optional pricing, shows owner below-cost warnings, and respects collapsed summary visibility", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/inventory/new");

    // Collapsed by default with safe unset summary
    await expect(page.getByTestId("pricing-collapsed-summary")).toHaveText(
      "Prices not set",
    );

    // Expand Pricing
    await page.getByTestId("section-pricing-toggle").click();
    await expect(page.getByTestId("section-pricing-content")).toBeVisible();

    const purchase = page.getByTestId("price-purchase-input");
    const wholesale = page.getByTestId("price-wholesale-input");
    const retail = page.getByTestId("price-retail-input");

    // Negative & >2 decimal validation (touched on blur)
    await retail.fill("-10");
    await retail.blur();
    await expect(page.getByTestId("price-retail-input-error")).toContainText(
      "Price cannot be negative.",
    );

    await retail.fill("12.345");
    await retail.blur();
    await expect(page.getByTestId("price-retail-input-error")).toContainText(
      "Use up to two decimal places.",
    );

    // Valid prices with below-cost warnings (owner-only, non-blocking)
    await purchase.fill("200");
    await wholesale.fill("180");
    await retail.fill("190.50");
    await retail.blur();

    await expect(
      page.getByTestId("price-wholesale-input-warning"),
    ).toContainText("Wholesale price is below the purchase price.");
    await expect(page.getByTestId("price-retail-input-warning")).toContainText(
      "Retail price is below the purchase price.",
    );

    // Collapse & confirm summary shows selling prices only (NEVER purchase cost 200!)
    await page.getByTestId("section-pricing-toggle").click();
    const summary = page.getByTestId("pricing-collapsed-summary");
    await expect(summary).toContainText("Retail");
    await expect(summary).toContainText("190.50");
    await expect(summary).toContainText("Wholesale");
    await expect(summary).toContainText("180");
    await expect(summary).not.toContainText("200");

    // Reopen & verify values preserved
    await page.getByTestId("section-pricing-toggle").click();
    await expect(purchase).toHaveValue("200");
    await expect(wholesale).toHaveValue("180");
    await expect(retail).toHaveValue("190.50");
  });

  test("honors hidden selling price visibility preference in collapsed Pricing summary", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem(
        "aparts.inventory.priceDisplayMode",
        "hidden",
      );
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/inventory/new");

    await page.getByTestId("section-pricing-toggle").click();
    await page.getByTestId("price-purchase-input").fill("100");
    await page.getByTestId("price-retail-input").fill("150");
    await page.getByTestId("section-pricing-toggle").click();

    await expect(page.getByTestId("pricing-collapsed-summary")).toHaveText(
      "Prices hidden",
    );
  });

  test("supports dynamic category specs, brand custom entry, compatible models, and category-change safeguard", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/inventory/new");

    // Open Product Specifications with no category selected
    await page.getByTestId("section-specifications-toggle").click();
    await expect(
      page.getByTestId("specifications-no-category-hint"),
    ).toBeVisible();

    // Select Category: Pressure Cooker
    await page.getByTestId("category-selector-trigger").click();
    await page
      .getByTestId("category-selector-sheet")
      .getByRole("option", { name: "Pressure Cooker" })
      .click();

    await expect(page.getByTestId("spec-field-capacity-value")).toBeVisible();
    await expect(page.getByTestId("spec-material-trigger")).toBeVisible();
    await expect(page.getByTestId("spec-field-diameter-value")).toBeVisible();

    // Add custom temporary brand
    await page.getByTestId("spec-brand-trigger").click();
    await page.getByTestId("spec-brand-search").fill("ApexCook");
    await page.getByTestId("spec-brand-add-custom").click();
    await expect(page.getByTestId("spec-brand-value")).toHaveText("ApexCook");

    // Enter part model number preserving exact technical characters
    await page.getByTestId("spec-model-input").fill("DC62-00233D");
    await expect(page.getByTestId("spec-model-input")).toHaveValue(
      "DC62-00233D",
    );

    // Enter decimal capacity & fractional size
    await page.getByTestId("spec-field-capacity-value").fill("5.5");
    await page.getByTestId("spec-field-size-value").fill("1/2");

    // Add two compatible models + verify duplicate prevention
    await page.getByTestId("add-compatible-model-btn").click();
    await page.getByTestId("compatible-model-brand-input").fill("Prestige");
    await page
      .getByTestId("compatible-model-number-input")
      .fill("SAMPLE-PC-100");
    await page.getByTestId("compatible-model-save").click();

    await page.getByTestId("add-compatible-model-btn").click();
    await page.getByTestId("compatible-model-brand-input").fill(" prestige ");
    await page
      .getByTestId("compatible-model-number-input")
      .fill("sample-pc-100");
    await page.getByTestId("compatible-model-save").click();
    await expect(page.getByTestId("compatible-model-error")).toContainText(
      "already been added",
    );

    await page
      .getByTestId("compatible-model-number-input")
      .fill("SAMPLE-PC-200");
    await page.getByTestId("compatible-model-save").click();
    await expect(page.getByTestId("compatible-models-count")).toHaveText(
      "2 added",
    );

    // Try switching Category to Gas Stove -> safeguard dialog appears for Capacity & Size
    await page.getByTestId("category-selector-trigger").click();
    await page
      .getByTestId("category-selector-sheet")
      .getByRole("option", { name: "Gas Stove" })
      .click();

    await expect(page.getByTestId("category-change-dialog")).toBeVisible();
    await expect(page.getByTestId("category-change-dialog")).toContainText(
      "Changing the category may remove some product specifications.",
    );
    await expect(
      page.getByTestId("category-change-affected-list"),
    ).toContainText("Capacity");

    // Keep Current Category -> Pressure Cooker & Capacity preserved
    await page.getByTestId("category-change-keep").click();
    await expect(page.getByTestId("category-selector-value")).toHaveText(
      "Pressure Cooker",
    );
    await expect(page.getByTestId("spec-field-capacity-value")).toHaveValue(
      "5.5",
    );

    // Switch again and confirm -> switches to Gas Stove, preserves Brand/Model/Compatible Models
    await page.getByTestId("category-selector-trigger").click();
    await page
      .getByTestId("category-selector-sheet")
      .getByRole("option", { name: "Gas Stove" })
      .click();
    await page.getByTestId("category-change-confirm").click();

    await expect(page.getByTestId("category-selector-value")).toHaveText(
      "Gas Stove",
    );
    await expect(
      page.getByTestId("spec-field-burnerSize-trigger"),
    ).toBeVisible();
    await expect(page.getByTestId("spec-brand-value")).toHaveText("ApexCook");
    await expect(page.getByTestId("spec-model-input")).toHaveValue(
      "DC62-00233D",
    );
    await expect(page.getByTestId("compatible-models-count")).toHaveText(
      "2 added",
    );
  });

  test("triggers unsaved changes confirmation when only pricing or specs are modified", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/inventory/new");

    await page.getByTestId("section-pricing-toggle").click();
    await page.getByTestId("price-retail-input").fill("99");

    await page.getByTestId("product-form-cancel").click();
    await expect(page.getByTestId("discard-changes-dialog")).toBeVisible();

    await page.getByTestId("discard-dialog-continue").click();
    await expect(page.getByTestId("price-retail-input")).toHaveValue("99");

    // Clicking Save without a photo blocks saving and shows inline error
    await page.getByTestId("product-form-save").click();
    await expect(page.getByTestId("photo-validation-error")).toHaveText(
      "Add at least one product photo.",
    );
  });

  test("has no horizontal overflow at 320px with Pricing and Specifications expanded", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto("/inventory/new");

    await page.getByTestId("category-selector-trigger").click();
    await page
      .getByTestId("category-selector-sheet")
      .getByRole("option", { name: "Washing Machine" })
      .click();

    await page.getByTestId("section-pricing-toggle").click();
    await page.getByTestId("section-specifications-toggle").click();

    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);
  });
});
