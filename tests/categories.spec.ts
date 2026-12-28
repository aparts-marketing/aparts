import { expect, test } from "@playwright/test";

test.describe("Category Management", () => {
  test("creates, validates duplicates, edits, persists across reload, and integrates with Inventory and Add Product", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/categories");

    // Initial seeded categories load cleanly (10 defaults, alphabetical)
    await expect(page.getByTestId("categories-total-count")).toHaveText(
      "10 Categories",
      { timeout: 10000 },
    );
    await expect(
      page.getByTestId("category-card-pressure-cooker"),
    ).toContainText("Pressure Cooker");
    await expect(
      page.getByTestId("category-card-pressure-cooker"),
    ).toContainText("6 subcategories");
    // Product count for Gas Stove matches actual sample products (4 active)
    await expect(page.getByTestId("category-card-gas-stove")).toContainText(
      "4 products",
    );

    // 1. Add Category validation + duplicate prevention
    await page.getByTestId("add-category-btn").click();
    await expect(page.getByTestId("category-form-modal")).toBeVisible();

    // Empty name validation
    await page.getByTestId("category-form-save").click();
    await expect(page.getByText("Category name is required.")).toBeVisible();

    // Case-insensitive whitespace-normalized duplicate check
    await page.getByTestId("category-name-input").fill("  gas   stove  ");
    await page.getByTestId("category-form-save").click();
    await expect(
      page.getByText('Category "Gas Stove" already exists.'),
    ).toBeVisible();

    // Unsaved changes confirmation on Cancel
    await page.getByTestId("category-form-cancel").click();
    await expect(page.getByTestId("category-discard-dialog")).toBeVisible();
    await page.getByTestId("category-discard-continue").click();
    await expect(page.getByTestId("category-form-modal")).toBeVisible();

    // Save & Add Another
    await page.getByTestId("category-name-input").fill("  Air   Cooler ");
    await page.getByTestId("category-icon-option-fan").click();
    await page
      .getByTestId("category-description-input")
      .fill("Pads, pumps, and motors.");
    await page.getByTestId("category-form-save-another").click();
    await expect(page.getByTestId("category-form-inline-notice")).toContainText(
      '"Air Cooler" saved',
    );

    // Create second category and close
    await page.getByTestId("category-name-input").fill("Induction Stove");
    await page.getByTestId("category-icon-option-zap").click();
    await page.getByTestId("category-form-save").click();
    await expect(page.getByTestId("category-form-modal")).toBeHidden();
    await expect(page.getByTestId("category-toast")).toContainText(
      'Category "Induction Stove" added.',
    );
    await expect(page.getByTestId("categories-total-count")).toHaveText(
      "12 Categories",
    );

    // 2. Hard reload verifies IndexedDB persistence and no duplicate seeding
    await page.reload();
    await expect(page.getByTestId("categories-total-count")).toHaveText(
      "12 Categories",
      { timeout: 10000 },
    );
    await expect(page.getByTestId("category-card-air-cooler")).toBeVisible();
    await expect(
      page.getByTestId("category-card-induction-stove"),
    ).toBeVisible();

    // 3. Edit & rename Gas Stove -> Gas Stoves (preserves product count & ID)
    await page
      .getByTestId("category-card-gas-stove")
      .getByTestId("category-actions-gas-stove")
      .click();
    await page.getByTestId("category-action-edit").click();
    await page.getByTestId("category-name-input").fill("Gas Stoves");
    await page.getByTestId("category-form-save").click();
    await expect(page.getByTestId("category-card-gas-stove")).toContainText(
      "Gas Stoves",
    );
    await expect(page.getByTestId("category-card-gas-stove")).toContainText(
      "4 products",
    );

    // 4. View Products opens Inventory filtered by stable category ID
    await page
      .getByTestId("category-card-gas-stove")
      .getByTestId("category-actions-gas-stove")
      .click();
    await page.getByTestId("category-action-view-products").click();
    await expect(page).toHaveURL(/\/inventory\?category=gas-stove$/);
    await expect(page.getByText("Gas Stoves").first()).toBeVisible();
    await expect(page.getByText("Brass Gas Stove Burner")).toBeVisible();
    // Newly created category appears live in Inventory chips
    await expect(page.getByTestId("category-chip-air-cooler")).toBeVisible();

    // 5. Add Product category selector includes new & renamed categories live
    await page.goto("/inventory/new");
    await page.getByTestId("category-selector-trigger").click();
    const sheet = page.getByTestId("category-selector-sheet");
    await expect(sheet).toBeVisible();
    await expect(sheet).toContainText("Air Cooler");
    await expect(sheet).toContainText("Gas Stoves");
    await page.keyboard.press("Escape");

    // 6. Archive & Restore workflow (excludes archived from Add Product)
    await page.goto("/categories");
    await page
      .getByTestId("category-card-air-cooler")
      .getByTestId("category-actions-air-cooler")
      .click();
    await page.getByTestId("category-action-archive").click();
    await expect(page.getByTestId("archive-category-dialog")).toBeVisible();
    await expect(page.getByTestId("archive-linked-counts")).toContainText("0");
    await page.getByTestId("archive-confirm-btn").click();
    await expect(page.getByTestId("category-card-air-cooler")).toContainText(
      "Archived",
    );

    // Archived filter shows Air Cooler
    await page.getByTestId("categories-filter-archived").click();
    await expect(page.getByTestId("category-card-air-cooler")).toBeVisible();
    await expect(page.getByTestId("category-card-gas-stove")).toHaveCount(0);

    // Excluded from Add Product selector
    await page.goto("/inventory/new");
    await page.getByTestId("category-selector-trigger").click();
    await expect(page.getByTestId("category-selector-sheet")).not.toContainText(
      "Air Cooler",
    );
    await page.keyboard.press("Escape");

    // Restore Air Cooler
    await page.goto("/categories");
    await page
      .getByTestId("category-card-air-cooler")
      .getByTestId("category-actions-air-cooler")
      .click();
    await page.getByTestId("category-action-restore").click();
    await expect(page.getByTestId("category-card-air-cooler")).toContainText(
      "Active",
    );
  });

  test("supports search, sort, empty search results, desktop table, and zero overflow across viewports", async ({
    page,
  }) => {
    const viewports = [
      { width: 320, height: 568 },
      { width: 360, height: 800 },
      { width: 390, height: 844 },
      { width: 430, height: 932 },
      { width: 768, height: 1024 },
      { width: 1440, height: 900 },
    ];

    await page.goto("/categories");
    await expect(page.getByTestId("categories-total-count")).toHaveText(
      "10 Categories",
      { timeout: 10000 },
    );

    for (const vp of viewports) {
      await page.setViewportSize(vp);
      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      );
      expect(
        overflow,
        `overflow at ${vp.width}x${vp.height}`,
      ).toBeLessThanOrEqual(1);
    }

    // Desktop shows table, hides mobile cards
    await page.setViewportSize({ width: 1440, height: 900 });
    await expect(page.getByTestId("categories-desktop-table")).toBeVisible();
    await expect(page.getByTestId("categories-mobile-list")).toBeHidden();

    // Sort toggle reverses alphabetical order
    const firstAsc = await page
      .locator('[data-testid^="category-row-"]')
      .first()
      .getAttribute("data-testid");
    await page.getByTestId("categories-sort-toggle").click();
    const firstDesc = await page
      .locator('[data-testid^="category-row-"]')
      .first()
      .getAttribute("data-testid");
    expect(firstAsc).not.toBe(firstDesc);
    expect(firstAsc).toBe("category-row-electric-iron");
    expect(firstDesc).toBe("category-row-water-purifier");

    // Search + no results + Clear Filters
    await page.getByTestId("categories-search-input").fill("zzznomatch");
    await expect(page.getByTestId("categories-no-results")).toBeVisible();
    await page.getByRole("button", { name: "Clear Filters" }).click();
    await expect(page.getByTestId("categories-desktop-table")).toBeVisible();

    // Desktop sidebar highlights Categories as current page
    const sidebarBtn = page
      .locator("aside")
      .getByRole("button", { name: "Categories", exact: true });
    await expect(sidebarBtn).toHaveAttribute("aria-current", "page");
  });

  test("preserves existing Dexie v2 products during non-destructive upgrade to v3", async ({
    page,
  }) => {
    // Load a static asset on the same origin so React does not open v3 first.
    await page.goto("/logo.svg");
    await page.evaluate(async () => {
      await new Promise<void>((resolve, reject) => {
        const req = indexedDB.open("aparts-prototype", 20);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains("demo")) {
            db.createObjectStore("demo", { keyPath: "id" });
          }
          if (!db.objectStoreNames.contains("catalogProducts")) {
            const store = db.createObjectStore("catalogProducts", {
              keyPath: "id",
            });
            store.createIndex("sku", "sku", { unique: true });
            store.createIndex("nameKey", "nameKey", { unique: true });
            store.createIndex("categoryId", "categoryId");
            store.createIndex("archived", "archived");
            store.createIndex("createdAt", "createdAt");
          }
          if (!db.objectStoreNames.contains("productPhotos")) {
            const p = db.createObjectStore("productPhotos", { keyPath: "id" });
            p.createIndex("productId", "productId");
            p.createIndex("[productId+displayOrder]", [
              "productId",
              "displayOrder",
            ]);
          }
          if (!db.objectStoreNames.contains("productCosts")) {
            db.createObjectStore("productCosts", { keyPath: "productId" });
          }
          if (!db.objectStoreNames.contains("priceHistory")) {
            const ph = db.createObjectStore("priceHistory", { keyPath: "id" });
            ph.createIndex("productId", "productId");
            ph.createIndex("[productId+timestamp]", ["productId", "timestamp"]);
          }
          if (!db.objectStoreNames.contains("stockMovements")) {
            const sm = db.createObjectStore("stockMovements", {
              keyPath: "id",
            });
            sm.createIndex("productId", "productId");
            sm.createIndex("operationId", "operationId", { unique: true });
            sm.createIndex("[productId+timestamp]", ["productId", "timestamp"]);
          }
          if (!db.objectStoreNames.contains("productSubmissions")) {
            const sub = db.createObjectStore("productSubmissions", {
              keyPath: "submissionId",
            });
            sub.createIndex("productId", "productId");
            sub.createIndex("createdAt", "createdAt");
          }
        };
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction(["catalogProducts"], "readwrite");
          tx.objectStore("catalogProducts").put({
            id: "prod-v2-legacy",
            sku: "AP-2050",
            name: "Legacy Mixer Coupler",
            nameKey: "legacy mixer coupler",
            categoryId: "custom-mixer",
            categoryName: "Custom Mixer",
            subcategoryId: null,
            subcategoryName: null,
            mainPhotoId: null,
            photoIds: [],
            wholesalePricePaise: null,
            retailPricePaise: null,
            stock: { mode: "counted", qty: null, lowStockThreshold: 2 },
            archived: false,
            version: 1,
            createdAt: "2026-12-27T00:00:00.000Z",
            updatedAt: "2026-12-27T00:00:00.000Z",
            syncState: "local",
          });
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
        req.onerror = () => reject(req.error);
      });
    });

    // Reload onto /categories -> triggers v2 -> v3 upgrade and preserves linked custom category.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/categories");
    await expect(page.getByTestId("categories-total-count")).toHaveText(
      "11 Categories",
      { timeout: 10000 },
    );
    await expect(page.getByTestId("category-card-custom-mixer")).toContainText(
      "Custom Mixer",
    );
    await expect(page.getByTestId("category-card-custom-mixer")).toContainText(
      "1 product",
    );

    // Confirm legacy product still exists intact in Inventory.
    await page.goto("/inventory?category=custom-mixer");
    await expect(page.getByText("Legacy Mixer Coupler")).toBeVisible();
  });
});
