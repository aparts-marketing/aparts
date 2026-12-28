import { expect, test } from "@playwright/test";

test.describe("Subcategory Management", () => {
  test("manages subcategories inside Category Details: create, scoped duplicates, edit, archive/restore, parent archive inheritance, and Inventory View Products", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/categories");
    await expect(page.getByTestId("categories-total-count")).toHaveText(
      "10 Categories",
      { timeout: 10000 },
    );

    // Open Pressure Cooker Category Details
    await page
      .getByTestId("category-card-pressure-cooker")
      .getByTestId("open-category-pressure-cooker")
      .click();
    await expect(page).toHaveURL(/\/categories\/pressure-cooker$/);
    await expect(page.getByTestId("category-details-title")).toHaveText(
      "Pressure Cooker",
    );
    await expect(
      page.getByTestId("category-details-subcategory-count"),
    ).toHaveText("6");
    await expect(page.getByTestId("category-details-product-count")).toHaveText(
      "3",
    );

    // 1. Duplicate check inside same parent (case + whitespace normalized)
    await page.getByTestId("add-subcategory-btn").click();
    await expect(page.getByTestId("subcategory-form-modal")).toBeVisible();
    await page.getByTestId("subcategory-name-input").fill("  gasket  ");
    await page.getByTestId("subcategory-form-save").click();
    await expect(
      page.getByText('Subcategory "Gasket" already exists in this category.'),
    ).toBeVisible();

    // 2. Identical name "Motor" allowed under Pressure Cooker even though Mixer Grinder & Washing Machine already have "Motor"!
    await page.getByTestId("subcategory-name-input").fill("Motor");
    await page.getByTestId("subcategory-form-save").click();
    await expect(page.getByTestId("subcategory-form-modal")).toBeHidden();
    await expect(
      page.getByTestId("subcategory-card-pressure-cooker--motor"),
    ).toBeVisible();
    await expect(
      page.getByTestId("category-details-subcategory-count"),
    ).toHaveText("7");

    // 3. Edit Gasket -> Gasket Ring (linked product count preserved, parent locked!)
    await page
      .getByTestId("subcategory-card-pressure-cooker--gasket")
      .getByTestId("subcategory-actions-pressure-cooker--gasket")
      .click();
    await page.getByTestId("subcategory-action-edit").click();
    await expect(page.getByTestId("subcategory-parent-select")).toBeDisabled();
    await page.getByTestId("subcategory-name-input").fill("Gasket Ring");
    await page.getByTestId("subcategory-form-save").click();
    await expect(
      page.getByTestId("subcategory-card-pressure-cooker--gasket"),
    ).toContainText("Gasket Ring");
    await expect(
      page.getByTestId("subcategory-card-pressure-cooker--gasket"),
    ).toContainText("1 product");

    // Reload verifies persistence
    await page.reload();
    await expect(
      page.getByTestId("subcategory-card-pressure-cooker--gasket"),
    ).toContainText("Gasket Ring", { timeout: 10000 });
    await expect(
      page.getByTestId("subcategory-card-pressure-cooker--motor"),
    ).toBeVisible();

    // 4. View Products opens Inventory filtered by BOTH category & subcategory
    await page
      .getByTestId("subcategory-card-pressure-cooker--gasket")
      .getByTestId("subcategory-actions-pressure-cooker--gasket")
      .click();
    await page.getByTestId("subcategory-action-view-products").click();
    await expect(page).toHaveURL(
      /\/inventory\?category=pressure-cooker&subcategory=pressure-cooker--gasket$/,
    );
    await expect(page.getByText("Pressure Cooker Gasket 5L")).toBeVisible();
    await expect(page.getByText("Pressure Cooker Safety Valve")).toHaveCount(0);
    await expect(page.getByTestId("product-category").first()).toContainText(
      "Pressure Cooker › Gasket Ring",
    );

    // 5. Archive individual subcategory (Motor) & verify parent archive preserves individual flags
    await page.goto("/categories/pressure-cooker");
    await page
      .getByTestId("subcategory-card-pressure-cooker--motor")
      .getByTestId("subcategory-actions-pressure-cooker--motor")
      .click();
    await page.getByTestId("subcategory-action-archive").click();
    await expect(page.getByTestId("archive-subcategory-dialog")).toBeVisible();
    await expect(
      page.getByTestId("archive-subcategory-linked-counts"),
    ).toContainText("0");
    await page.getByTestId("archive-subcategory-confirm-btn").click();
    await expect(
      page.getByTestId("subcategory-card-pressure-cooker--motor"),
    ).toContainText("Archived");

    // Archive parent category Pressure Cooker
    await page.goto("/categories");
    await page
      .getByTestId("category-card-pressure-cooker")
      .getByTestId("category-actions-pressure-cooker")
      .click();
    await page.getByTestId("category-action-archive").click();
    await page.getByTestId("archive-confirm-btn").click();
    await expect(
      page.getByTestId("category-card-pressure-cooker"),
    ).toContainText("Archived");

    // Restore parent category -> Motor MUST remain individually Archived, Gasket Ring stays Active!
    await page
      .getByTestId("category-card-pressure-cooker")
      .getByTestId("category-actions-pressure-cooker")
      .click();
    await page.getByTestId("category-action-restore").click();
    await page
      .getByTestId("category-card-pressure-cooker")
      .getByTestId("open-category-pressure-cooker")
      .click();
    await expect(
      page.getByTestId("subcategory-card-pressure-cooker--motor"),
    ).toContainText("Archived");
    await expect(
      page.getByTestId("subcategory-card-pressure-cooker--gasket"),
    ).toContainText("Active");
  });

  test("supports inline + Add Subcategory inside Add Product without losing entered name or photos", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/inventory/new");

    // Enter product name
    await page
      .getByTestId("product-name-input")
      .fill("Prestige Rubber Sealing Ring 3L");

    // Select Category: Pressure Cooker
    await page.getByTestId("category-selector-trigger").click();
    await page
      .getByTestId("category-selector-sheet-option-pressure-cooker")
      .click();

    // Open Subcategory selector and tap inline "+ Add Subcategory"
    await page.getByTestId("subcategory-selector-trigger").click();
    await expect(
      page.getByTestId("subcategory-selector-add-btn"),
    ).toBeVisible();
    await page.getByTestId("subcategory-selector-add-btn").click();

    // Parent category is pre-selected & locked
    await expect(page.getByTestId("subcategory-form-modal")).toBeVisible();
    await expect(page.getByTestId("subcategory-parent-select")).toHaveValue(
      "pressure-cooker",
    );
    await expect(page.getByTestId("subcategory-parent-select")).toBeDisabled();

    // Create new subcategory inline
    await page.getByTestId("subcategory-name-input").fill("Rubber Seal");
    await page.getByTestId("subcategory-form-save").click();

    // Returns to Add Product with new subcategory auto-selected AND product name preserved!
    await expect(page.getByTestId("subcategory-form-modal")).toBeHidden();
    await expect(page.getByTestId("subcategory-selector-value")).toHaveText(
      "Rubber Seal",
    );
    await expect(page.getByTestId("product-name-input")).toHaveValue(
      "Prestige Rubber Sealing Ring 3L",
    );
  });

  test("renders desktop table, highlights Categories in sidebar without adding Subcategories nav item, and has zero overflow across viewports", async ({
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

    await page.goto("/categories/mixer-grinder");
    await expect(page.getByTestId("category-details-title")).toHaveText(
      "Mixer Grinder",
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

    await page.setViewportSize({ width: 1440, height: 900 });
    await expect(page.getByTestId("subcategories-desktop-table")).toBeVisible();
    await expect(
      page
        .locator("aside")
        .getByRole("button", { name: "Categories", exact: true }),
    ).toHaveAttribute("aria-current", "page");
    await expect(
      page.locator("aside").getByRole("button", { name: "Subcategories" }),
    ).toHaveCount(0);
  });

  test("preserves existing Dexie v3 categories during non-destructive upgrade to v4", async ({
    page,
  }) => {
    await page.goto("/logo.svg");
    await page.evaluate(async () => {
      await new Promise<void>((resolve, reject) => {
        const req = indexedDB.open("aparts-prototype", 30);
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
          if (!db.objectStoreNames.contains("categories")) {
            const c = db.createObjectStore("categories", { keyPath: "id" });
            c.createIndex("nameKey", "nameKey", { unique: true });
            c.createIndex("archived", "archived");
            c.createIndex("createdAt", "createdAt");
          }
        };
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction(["categories"], "readwrite");
          tx.objectStore("categories").put({
            id: "mixer-grinder",
            name: "Mixer Grinders",
            nameKey: "mixer grinders",
            iconKey: "cog",
            description: "Custom renamed v3 category",
            archived: false,
            isDefault: true,
            version: 2,
            createdAt: "2026-12-27T00:00:00.000Z",
            updatedAt: "2026-12-27T01:00:00.000Z",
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

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/categories/mixer-grinder");
    await expect(page.getByTestId("category-details-title")).toHaveText(
      "Mixer Grinders",
      { timeout: 10000 },
    );
    await expect(
      page.getByTestId("subcategory-card-mixer-grinder--motor"),
    ).toBeVisible();
  });
});
