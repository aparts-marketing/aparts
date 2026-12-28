import { expect, test } from "@playwright/test";

const SAMPLE_PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEElEQVR42mP8z8AARAwMDAwAAgAB/0P9aAAAAABJRU5ErkJggg==";

test.describe("Custom Fields & Dynamic Specifications", () => {
  test("tabs, CRUD with live preview/options/units, ordering, reload persistence, and no sidebar item", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/categories/mixer-grinder");

    // No separate Custom Fields item in desktop sidebar
    await expect(
      page
        .locator("aside")
        .getByRole("button", { name: "Custom Fields", exact: true }),
    ).toHaveCount(0);

    // Two tabs present inside Category Details
    await expect(page.getByTestId("category-tab-subcategories")).toBeVisible();
    await expect(page.getByTestId("category-tab-custom-fields")).toBeVisible();

    await page.getByTestId("category-tab-custom-fields").click();
    await expect(page.getByTestId("custom-fields-tab")).toBeVisible();

    // Filter by Motor subcategory -> shows Motor-specific fields
    await page
      .getByTestId("custom-fields-scope-select")
      .selectOption("mixer-grinder--motor");
    await expect(page.getByText("Wattage", { exact: true })).toBeVisible();
    await expect(page.getByText("Winding Type", { exact: true })).toBeVisible();

    // Create a new custom dropdown field scoped to Motor
    await page.getByTestId("add-custom-field-btn").click();
    const modal = page.getByTestId("custom-field-form-modal");
    await expect(modal).toBeVisible();

    await modal.getByTestId("custom-field-name-input").fill("Insulation Class");
    await modal
      .getByTestId("custom-field-type-select")
      .selectOption("dropdown");
    await modal.getByTestId("custom-field-new-option-input").fill("Class B");
    await modal.getByTestId("custom-field-add-option-btn").click();
    await modal.getByTestId("custom-field-new-option-input").fill("Class F");
    await modal.getByTestId("custom-field-add-option-btn").click();

    // Live field preview updates immediately
    await expect(modal.getByTestId("custom-field-live-preview")).toContainText(
      "Insulation Class",
    );

    // Advanced options collapsed by default
    await expect(modal.getByTestId("custom-field-advanced-panel")).toHaveCount(
      0,
    );
    await modal.getByTestId("custom-field-advanced-toggle").click();
    await expect(
      modal.getByTestId("custom-field-advanced-panel"),
    ).toBeVisible();

    await modal.getByTestId("custom-field-save-btn").click();
    await expect(modal).toHaveCount(0);
    await expect(
      page.getByRole("heading", { name: "Insulation Class", exact: true }),
    ).toBeVisible();

    // Reorder: Move Insulation Class up and verify persistence across reload
    const upBtn = page.getByTestId(
      "custom-field-up-mixer-grinder--motor__insulationclass",
    );
    await upBtn.click();

    await page.reload();
    await page.getByTestId("category-tab-custom-fields").click();
    await page
      .getByTestId("custom-fields-scope-select")
      .selectOption("mixer-grinder--motor");
    await expect(
      page.getByRole("heading", { name: "Insulation Class", exact: true }),
    ).toBeVisible();

    // Archive and restore flow
    await page
      .getByTestId("custom-field-actions-mixer-grinder--motor__insulationclass")
      .click();
    await page.getByTestId("custom-field-action-archive").click();
    await expect(page.getByTestId("archive-custom-field-dialog")).toBeVisible();
    await page.getByTestId("archive-custom-field-confirm").click();
    await page.getByTestId("custom-fields-filter-archived").click();
    await expect(
      page.getByRole("heading", { name: "Insulation Class", exact: true }),
    ).toBeVisible();
  });

  test("Add Product renders inherited + subcategory fields and preserves boolean No + units", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(
      "/categories/refrigerator?tab=custom-fields&subcategory=refrigerator--compressor",
    );

    // Refrigerator Compressor shows inherited fields clearly marked
    await expect(
      page.getByTestId("custom-field-inherited-refrigerator__refrigeranttype"),
    ).toBeVisible();
    await expect(
      page.getByTestId(
        "custom-field-card-refrigerator--compressor__horsepower",
      ),
    ).toBeVisible();

    // Add a Yes/No field on Compressor
    await page.getByTestId("add-custom-field-btn").click();
    await page.getByTestId("custom-field-name-input").fill("Thermal Protected");
    await page.getByTestId("custom-field-type-select").selectOption("boolean");
    await page.getByTestId("custom-field-save-btn").click();
    await expect(
      page.getByRole("heading", { name: "Thermal Protected", exact: true }),
    ).toBeVisible();

    // Navigate to Add Product, select Refrigerator -> Compressor, fill specs & save
    await page.goto("/inventory/new");
    const fileInput = page.locator('input[type="file"]').first();
    await fileInput.setInputFiles({
      name: "compressor.png",
      mimeType: "image/png",
      buffer: Buffer.from(SAMPLE_PNG_BASE64, "base64"),
    });
    await page.getByTestId("product-name-input").fill("LG Compressor 1/6HP");
    await page.getByTestId("category-selector-trigger").click();
    await page
      .getByRole("option", { name: "Refrigerator", exact: true })
      .click();
    await page.getByTestId("subcategory-selector-trigger").click();
    await page.getByRole("option", { name: "Compressor", exact: true }).click();

    await page.getByTestId("section-specifications-toggle").click();
    await expect(page.getByTestId("spec-field-horsepower-value")).toBeVisible();
    await page.getByTestId("spec-field-horsepower-value").fill("1/6");
    await page.getByTestId("spec-field-thermalProtected-no").click();

    await page.getByTestId("product-form-save").click();
    await expect(page.getByTestId("product-added-success-sheet")).toBeVisible({
      timeout: 10000,
    });
    await page.getByTestId("success-view-product").click();
    await expect(page.getByTestId("product-detail-specs")).toContainText(
      "1/6 HP",
    );
    await expect(page.getByTestId("product-detail-specs")).toContainText("No");
  });

  test("preserves existing Dexie v4 data non-destructively when upgrading to v5", async ({
    page,
  }) => {
    await page.goto("/logo.svg");
    const upgraded = await page.evaluate(async () => {
      const dbName = "aparts-prototype";
      await new Promise<void>((res, rej) => {
        const del = indexedDB.deleteDatabase(dbName);
        del.onsuccess = () => res();
        del.onerror = () => rej(del.error);
      });
      await new Promise<void>((res, rej) => {
        const req = indexedDB.open(dbName, 40);
        req.onupgradeneeded = () => {
          const db = req.result;
          db.createObjectStore("demo", { keyPath: "id" });
          const cats = db.createObjectStore("categories", { keyPath: "id" });
          cats.createIndex("nameKey", "nameKey", { unique: true });
          cats.createIndex("archived", "archived");
          cats.createIndex("createdAt", "createdAt");
          const subs = db.createObjectStore("subcategories", { keyPath: "id" });
          subs.createIndex("parentId", "parentId");
          subs.createIndex("parentId+nameKey", ["parentId", "nameKey"], {
            unique: true,
          });
          subs.createIndex("archived", "archived");
          subs.createIndex("createdAt", "createdAt");
          db.createObjectStore("catalogProducts", { keyPath: "id" });
          db.createObjectStore("productPhotos", { keyPath: "id" });
          db.createObjectStore("productCosts", { keyPath: "productId" });
          db.createObjectStore("priceHistory", { keyPath: "id" });
          db.createObjectStore("stockMovements", { keyPath: "id" });
          db.createObjectStore("productSubmissions", {
            keyPath: "submissionId",
          });
        };
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction(
            ["categories", "subcategories"],
            "readwrite",
          );
          tx.objectStore("categories").put({
            id: "mixer-grinder",
            name: "Mixer Grinder",
            nameKey: "mixer grinder",
            archived: false,
            version: 1,
            createdAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-01-01T00:00:00.000Z",
          });
          tx.objectStore("subcategories").put({
            id: "mixer-grinder--motor",
            parentId: "mixer-grinder",
            name: "Motor",
            nameKey: "motor",
            archived: false,
            version: 1,
            createdAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-01-01T00:00:00.000Z",
          });
          tx.oncomplete = () => {
            db.close();
            res();
          };
        };
        req.onerror = () => rej(req.error);
      });
      return true;
    });
    expect(upgraded).toBe(true);

    await page.goto("/categories/mixer-grinder?tab=custom-fields");
    await expect(page.getByTestId("custom-fields-tab")).toBeVisible();

    const dbState = await page.evaluate(
      () =>
        new Promise<{
          version: number;
          hasCustomFields: boolean;
          hasMotorSub: boolean;
        }>((resolve, reject) => {
          const req = indexedDB.open("aparts-prototype");
          req.onerror = () => reject(req.error);
          req.onsuccess = () => {
            const db = req.result;
            const tx = db.transaction("subcategories", "readonly");
            const getSub = tx
              .objectStore("subcategories")
              .get("mixer-grinder--motor");
            getSub.onsuccess = () => {
              resolve({
                version: db.version,
                hasCustomFields: db.objectStoreNames.contains("customFields"),
                hasMotorSub: Boolean(getSub.result),
              });
              db.close();
            };
          };
        }),
    );

    expect(dbState).toEqual({
      version: 50,
      hasCustomFields: true,
      hasMotorSub: true,
    });
  });

  test("zero horizontal overflow at 320px, 390px, 768px, and 1440px", async ({
    page,
  }) => {
    for (const vp of [
      { width: 320, height: 640 },
      { width: 390, height: 844 },
      { width: 768, height: 1024 },
      { width: 1440, height: 900 },
    ]) {
      await page.setViewportSize(vp);
      await page.goto("/categories/mixer-grinder?tab=custom-fields");
      await expect(page.getByTestId("custom-fields-tab")).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(overflow, `overflow at ${vp.width}px`).toBeLessThanOrEqual(0);
    }
  });
});
