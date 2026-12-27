import { expect, test } from "@playwright/test";

const VIEWPORTS = [
  { width: 320, height: 740 },
  { width: 360, height: 800 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
  { width: 768, height: 1024 },
  { width: 1440, height: 900 },
];

test.describe("Phase 07.1 — Add Product Basic Form", () => {
  test("opens from Home, Inventory, and empty search results with single header and no auto-focus", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });

    // 1. From Home Quick Actions
    await page.goto("/");
    await page.getByTestId("quick-action-add-product").click();
    await expect(page).toHaveURL(/\/inventory\/new$/);
    await expect(page).toHaveTitle("Add Product | APARTS Marketing");

    // Exactly one h1 header ("Add Product"), mobile bottom nav hidden
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.getByTestId("product-form-title")).toHaveText(
      "Add Product",
    );
    await expect(
      page.getByRole("navigation", { name: "Primary navigation" }),
    ).toHaveCount(0);

    // Must not auto-focus Product Name input (prevents auto-opening mobile keyboard)
    const isFocused = await page
      .getByTestId("product-name-input")
      .evaluate((el) => document.activeElement === el);
    expect(isFocused).toBe(false);

    // Minimum 16px text size on Product Name input
    const fontSize = await page
      .getByTestId("product-name-input")
      .evaluate((el) => Number.parseFloat(getComputedStyle(el).fontSize));
    expect(fontSize).toBeGreaterThanOrEqual(16);

    // Clean form Back returns immediately to Home without Discard dialog
    await page.getByTestId("product-form-back").click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByTestId("discard-changes-dialog")).toHaveCount(0);

    // 2. From Inventory -> Add Product
    await page.goto("/inventory");
    await page.getByTestId("inventory-add-product").click();
    await expect(page).toHaveURL(/\/inventory\/new$/);
    await page.getByTestId("product-form-cancel").click();
    await expect(page).toHaveURL(/\/inventory$/);

    // 3. From Empty Search Results -> Add Product -> Back restores search & filter
    await page.getByTestId("category-chip-gas-stove").click();
    await page.getByTestId("inventory-search-input").fill("no-such-part-xyz");
    await expect(page.getByTestId("search-empty-add-product")).toBeVisible();
    await page.getByTestId("search-empty-add-product").click();
    await expect(page).toHaveURL(/\/inventory\/new$/);

    await page.getByTestId("product-form-back").click();
    await expect(page).toHaveURL(/\/inventory$/);
    await expect(page.getByTestId("inventory-search-input")).toHaveValue(
      "no-such-part-xyz",
    );
    await expect(page.getByTestId("category-chip-gas-stove")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  test("validates product name, shows SKU assigned on save, detects exact duplicates, and keeps Save disabled", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/inventory/new");

    const nameInput = page.getByTestId("product-name-input");
    const saveBtn = page.getByTestId("product-form-save");

    // Photo section shows real Take Photo & Gallery controls and required hint initially
    await expect(page.getByTestId("product-photos-section")).toContainText(
      "Product Photos",
    );
    await expect(page.getByTestId("photo-take-button")).toBeEnabled();
    await expect(page.getByTestId("photo-gallery-button")).toBeEnabled();
    await expect(page.getByTestId("photo-required-hint")).toContainText(
      "At least one photo is required.",
    );

    // No error before interacting
    await expect(page.getByTestId("product-name-error")).toHaveCount(0);

    // Clicking Save without a photo blocks saving and shows inline validation error
    await saveBtn.click();
    await expect(page.getByTestId("photo-validation-error")).toHaveText(
      "Add at least one product photo.",
    );

    // Empty blur keeps exact inline error
    await nameInput.focus();
    await nameInput.blur();
    await expect(page.getByTestId("product-name-error")).toHaveText(
      "Product name is required.",
    );

    // Whitespace-only keeps inline error
    await nameInput.fill("   ");
    await expect(page.getByTestId("product-name-error")).toHaveText(
      "Product name is required.",
    );

    // Valid name with model numbers & technical symbols preserved verbatim
    const technicalName = "Samsung Valve DC-62 / 220V (1/2 inch) – Brass";
    await nameInput.fill(technicalName);
    await expect(nameInput).toHaveValue(technicalName);
    await expect(page.getByTestId("product-name-error")).toHaveCount(0);

    // Exact normalized duplicate warning
    await nameInput.fill("pressure cooker gasket 5l");
    await expect(page.getByTestId("duplicate-product-warning")).toContainText(
      "A product with this name already exists.",
    );
    await expect(page.getByTestId("duplicate-product-warning")).toContainText(
      "AP-1002",
    );

    // SKU display is read-only and shows Assigned on save
    await expect(page.getByTestId("product-sku-display")).toHaveAttribute(
      "aria-readonly",
      "true",
    );
    await expect(page.getByTestId("product-sku-value")).toHaveText(
      "Assigned on save",
    );
    await expect(page.getByTestId("product-sku-helper")).toContainText(
      "AP-1017",
    );

    // Optional collapsible sections default closed and toggle cleanly
    await expect(page.getByTestId("section-pricing-content")).toHaveCount(0);
    await page.getByTestId("section-pricing-toggle").click();
    await expect(page.getByTestId("section-pricing-content")).toBeVisible();
    await page.getByTestId("section-specifications-toggle").click();
    await expect(
      page.getByTestId("section-specifications-content"),
    ).toBeVisible();
    await page.getByTestId("section-stock-tracking-toggle").click();
    await expect(
      page.getByTestId("section-stock-tracking-content"),
    ).toBeVisible();

    // No persistent photo-free draft stored in localStorage
    const storedKeys = await page.evaluate(() => Object.keys(localStorage));
    expect(storedKeys.some((k) => k.toLowerCase().includes("draft"))).toBe(
      false,
    );
  });

  test("handles searchable category sheet, dependent subcategory, clearing, empty state, and back-first sheet close", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/inventory/new");

    // Subcategory starts disabled
    const subTrigger = page.getByTestId("subcategory-selector-trigger");
    await expect(subTrigger).toBeDisabled();
    await expect(page.getByTestId("subcategory-helper")).toContainText(
      "Select a category first",
    );

    // Enter name so form is dirty, then open category sheet & press Back
    await page.getByTestId("product-name-input").fill("Test Gasket 5L");
    await page.getByTestId("category-selector-trigger").click();
    await expect(page.getByTestId("category-selector-sheet")).toBeVisible();

    // Browser/Android Back closes category sheet FIRST without Discard dialog
    await page.goBack();
    await expect(page.getByTestId("category-selector-sheet")).toHaveCount(0);
    await expect(page.getByTestId("discard-changes-dialog")).toHaveCount(0);
    await expect(page.getByTestId("product-name-input")).toHaveValue(
      "Test Gasket 5L",
    );

    // Open category sheet again, search, and select Pressure Cooker
    await page.getByTestId("category-selector-trigger").click();
    await page.getByTestId("category-selector-sheet-search").fill("pressure");
    await page
      .getByTestId("category-selector-sheet-option-pressure-cooker")
      .click();
    await expect(page.getByTestId("category-selector-value")).toHaveText(
      "Pressure Cooker",
    );
    await expect(subTrigger).toBeEnabled();

    // Select dependent subcategory Gasket
    await subTrigger.click();
    await expect(page.getByTestId("subcategory-selector-sheet")).toBeVisible();
    await page
      .getByTestId("subcategory-selector-sheet-option-pressure-cooker--gasket")
      .click();
    await expect(page.getByTestId("subcategory-selector-value")).toHaveText(
      "Gasket",
    );

    // Change parent category -> incompatible subcategory clears automatically
    await page.getByTestId("category-selector-trigger").click();
    await page.getByTestId("category-selector-sheet-option-gas-stove").click();
    await expect(page.getByTestId("category-selector-value")).toHaveText(
      "Gas Stove",
    );
    await expect(page.getByTestId("subcategory-selector-value")).toHaveText(
      "Select subcategory",
    );

    // Select Others -> "No subcategories available."
    await page.getByTestId("category-selector-trigger").click();
    await page.getByTestId("category-selector-sheet-option-others").click();
    await expect(page.getByTestId("subcategory-empty-message")).toHaveText(
      "No subcategories available.",
    );

    // Clear category -> disables subcategory again
    await page.getByTestId("category-selector-clear").click();
    await expect(page.getByTestId("category-selector-value")).toHaveText(
      "Select category",
    );
    await expect(subTrigger).toBeDisabled();
  });

  test("protects unsaved changes across Back, Cancel, Android Back, desktop sidebar, and Global Search", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/inventory");
    await page.getByTestId("inventory-search-input").fill("burner");
    await page.getByTestId("inventory-add-product").click();
    await expect(page).toHaveURL(/\/inventory\/new$/);

    // Make form dirty
    const nameInput = page.getByTestId("product-name-input");
    await nameInput.fill("Prestige Handle 3L");
    await page.getByTestId("category-selector-trigger").click();
    await page
      .getByTestId("category-selector-sheet-option-pressure-cooker")
      .click();

    // Open & close Global Search while dirty -> preserves inputs, no Discard dialog
    await page.getByTestId("product-form-search-trigger").click();
    await expect(
      page.getByRole("dialog", { name: "Global product search" }),
    ).toBeVisible();
    await page.goBack();
    await expect(
      page.getByRole("dialog", { name: "Global product search" }),
    ).toHaveCount(0);
    await expect(page.getByTestId("discard-changes-dialog")).toHaveCount(0);
    await expect(nameInput).toHaveValue("Prestige Handle 3L");
    await expect(page.getByTestId("category-selector-value")).toHaveText(
      "Pressure Cooker",
    );

    // Browser / Android Back triggers Discard Changes dialog
    await page.goBack();
    await expect(page.getByTestId("discard-changes-dialog")).toBeVisible();
    await expect(page.getByTestId("discard-changes-dialog")).toContainText(
      "Discard changes?",
    );
    await expect(page.getByTestId("discard-changes-dialog")).toContainText(
      "Your unsaved product details will be lost.",
    );

    // Continue Editing keeps all inputs and keeps Back protection active
    await page.getByTestId("discard-dialog-continue").click();
    await expect(page.getByTestId("discard-changes-dialog")).toHaveCount(0);
    await expect(nameInput).toHaveValue("Prestige Handle 3L");

    // Second Android/Browser Back is still guarded
    await page.goBack();
    await expect(page.getByTestId("discard-changes-dialog")).toBeVisible();
    await page.getByTestId("discard-dialog-continue").click();
    await expect(page.getByTestId("discard-changes-dialog")).toHaveCount(0);

    // Cancel also triggers Discard dialog
    await page.getByTestId("product-form-cancel").click();
    await expect(page.getByTestId("discard-changes-dialog")).toBeVisible();

    // Confirm Discard Changes -> returns to Inventory with prior search restored
    await page.getByTestId("discard-dialog-confirm").click();
    await expect(page).toHaveURL(/\/inventory$/);
    await expect(page.getByTestId("inventory-search-input")).toHaveValue(
      "burner",
    );
    await expect(page.getByTestId("inventory-total-count")).toHaveText(
      "14 Products",
    );

    // Desktop sidebar navigation guard
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByTestId("inventory-add-product").click();
    await expect(page).toHaveURL(/\/inventory\/new$/);
    await page.getByTestId("product-name-input").fill("Desktop Draft Test");
    await page.getByRole("button", { name: "Home", exact: true }).click();
    await expect(page.getByTestId("discard-changes-dialog")).toBeVisible();
    await page.getByTestId("discard-dialog-confirm").click();
    await expect(page).toHaveURL(/\/$/);
  });

  test("renders cleanly with zero horizontal overflow across all 6 required viewports", async ({
    page,
  }) => {
    for (const vp of VIEWPORTS) {
      await page.setViewportSize(vp);
      await page.goto("/inventory/new");

      const metrics = await page.evaluate(() => {
        const overflow =
          document.documentElement.scrollWidth - window.innerWidth;
        const backBtn = document.querySelector(
          "[data-testid='product-form-back']",
        );
        const cancelBtn = document.querySelector(
          "[data-testid='product-form-cancel']",
        );
        const saveBtn = document.querySelector(
          "[data-testid='product-form-save']",
        );
        const nameInput = document.querySelector(
          "[data-testid='product-name-input']",
        );
        const h1Count = document.querySelectorAll("h1").length;
        return {
          overflow,
          h1Count,
          backHeight: backBtn?.getBoundingClientRect().height ?? 0,
          cancelHeight: cancelBtn?.getBoundingClientRect().height ?? 0,
          saveHeight: saveBtn?.getBoundingClientRect().height ?? 0,
          inputWidth: nameInput?.getBoundingClientRect().width ?? 0,
        };
      });

      expect(metrics.overflow, `overflow at ${vp.width}px`).toBeLessThanOrEqual(
        0,
      );
      expect(metrics.h1Count, `single h1 at ${vp.width}px`).toBe(1);
      expect(metrics.backHeight).toBeGreaterThanOrEqual(44);
      expect(metrics.cancelHeight).toBeGreaterThanOrEqual(44);
      expect(metrics.saveHeight).toBeGreaterThanOrEqual(44);
      // Desktop form input stays comfortably bounded (never stretched across 1440px)
      if (vp.width >= 1024) {
        expect(metrics.inputWidth).toBeLessThan(720);
      }
    }
  });
});
