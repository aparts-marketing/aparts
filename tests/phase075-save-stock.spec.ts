import { expect, test, type Page } from "@playwright/test";

async function createSyntheticPng(
  page: Page,
  name: string,
  color: string,
  width = 640,
  height = 480,
): Promise<{ name: string; mimeType: string; buffer: Buffer }> {
  const b64 = await page.evaluate(
    ({ c, w, h }) => {
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = c;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 40px sans-serif";
      ctx.fillText("APARTS", 60, 240);
      return canvas.toDataURL("image/png").split(",")[1]!;
    },
    { c: color, w: width, h: height },
  );
  return {
    name,
    mimeType: "image/png",
    buffer: Buffer.from(b64, "base64"),
  };
}

test.describe("Phase 07.5 — Stock Tracking, Atomic Save & Opening Stock", () => {
  test("saves product with name + photo only, keeps opening stock unset, persists across reload, and appears in Inventory & Search", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/inventory/new");

    const img = await createSyntheticPng(page, "valve-1.png", "#0b6e66");

    // 1. Validate missing photo & missing name on Save click
    await page.getByTestId("product-form-save").click();
    await expect(page.getByTestId("photo-validation-error")).toHaveText(
      "Add at least one product photo.",
    );

    await page.getByTestId("photo-gallery-button-input").setInputFiles(img);
    await expect(page.getByTestId("photo-main-meta")).toBeVisible({
      timeout: 10000,
    });

    await page.getByTestId("product-form-save").click();
    await expect(page.getByTestId("product-name-error")).toHaveText(
      "Product name is required.",
    );

    // 2. Save with ONLY name + 1 photo (no category, no prices, no specs!)
    await page.getByTestId("product-name-input").fill("Brass Nozzle 0.5mm");
    await page.getByTestId("product-form-save").click();

    const sheet = page.getByTestId("product-added-success-sheet");
    await expect(sheet).toBeVisible({ timeout: 10000 });
    await expect(sheet).toContainText("Product Added Successfully");
    await expect(sheet).toContainText("Saved on this device.");
    await expect(page.getByTestId("success-product-name")).toHaveText(
      "Brass Nozzle 0.5mm",
    );
    await expect(page.getByTestId("success-stock-status")).toHaveText(
      "Stock not set",
    );
    const skuText = (
      await page.getByTestId("success-product-sku").textContent()
    )
      ?.replace("SKU:", "")
      ?.trim();
    expect(skuText).toMatch(/^AP-\d+$/);

    // 3. Skip for Now -> navigate to Inventory and verify immediately visible
    await page.getByTestId("success-skip-for-now").click();
    await expect(page).toHaveURL(/\/inventory$/);
    await expect(page.getByText("Brass Nozzle 0.5mm")).toBeVisible();

    // Verify product count incremented (14 sample active + 1 new = 15)
    await expect(page.getByTestId("inventory-header")).toContainText("15");

    // 4. Hard reload page -> verify real IndexedDB persistence + Blob photo loads!
    await page.reload();
    await expect(page.getByText("Brass Nozzle 0.5mm")).toBeVisible({
      timeout: 10000,
    });
    const cardImg = page.locator(`[data-product-sku="${skuText}"] img`).first();
    await expect(cardImg).toBeVisible();
    const imgSrc = await cardImg.getAttribute("src");
    expect(imgSrc).toMatch(/^blob:/);

    // 5. Verify duplicate name protection persists against saved IndexedDB record
    await page.goto("/inventory/new");
    await page.getByTestId("product-name-input").fill("  brass nozzle 0.5mm ");
    await expect(page.getByTestId("duplicate-product-warning")).toContainText(
      "A product with this name already exists.",
    );
    await expect(page.getByTestId("product-form-save")).toBeDisabled();
  });

  test("records full specs, prices, compatible models, multiple photos & separate zero opening stock", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/inventory/new");

    const img1 = await createSyntheticPng(page, "main.png", "#14532d");
    const img2 = await createSyntheticPng(page, "side.png", "#1e3a8a");
    await page
      .getByTestId("photo-gallery-button-input")
      .setInputFiles([img1, img2]);
    await expect(page.getByTestId("photo-count-label")).toHaveText("2 photos", {
      timeout: 10000,
    });
    await expect(page.locator('[data-testid^="photo-thumbnail-"]')).toHaveCount(
      2,
    );

    await page
      .getByTestId("product-name-input")
      .fill("Induction Coil Assembly 1800W");

    // Select Category & expand Pricing + Specs + Stock Tracking
    await page.getByTestId("category-selector-trigger").click();
    await page
      .getByTestId("category-selector-sheet")
      .getByRole("option", { name: "Washing Machine" })
      .click();

    await page.getByTestId("section-pricing-toggle").click();
    await page.getByTestId("price-purchase-input").fill("300");
    await page.getByTestId("price-wholesale-input").fill("380.50");
    await page.getByTestId("price-retail-input").fill("450.25");

    await page.getByTestId("section-specifications-toggle").click();
    await page.getByTestId("add-compatible-model-btn").click();
    await page.getByTestId("compatible-model-brand-input").fill("Samsung");
    await page
      .getByTestId("compatible-model-number-input")
      .fill("SAMPLE-IND-900");
    await page.getByTestId("compatible-model-save").click();

    // Invalid threshold auto-validation test
    await page.getByTestId("section-stock-tracking-toggle").click();
    await page.getByTestId("low-stock-threshold-input").fill("2.5");
    await page.getByTestId("product-form-save").click();
    await expect(page.getByTestId("low-stock-threshold-error")).toContainText(
      "whole number",
    );

    // Fix threshold to 10 and save
    await page.getByTestId("low-stock-threshold-input").fill("10");
    await page.getByTestId("product-form-save").click();

    await expect(page.getByTestId("product-added-success-sheet")).toBeVisible({
      timeout: 10000,
    });
    const skuText = (
      await page.getByTestId("success-product-sku").textContent()
    )
      ?.replace("SKU:", "")
      ?.trim();

    // Set explicit zero opening stock separately
    await page.getByTestId("success-set-opening-stock").click();
    await expect(page.getByTestId("opening-stock-sheet")).toBeVisible();
    await page.getByTestId("opening-stock-qty-input").fill("0");
    await page.getByTestId("opening-stock-save").click();

    await expect(page).toHaveURL(new RegExp(`/inventory/${skuText}$`), {
      timeout: 10000,
    });
    await expect(page.getByTestId("product-detail-title")).toHaveText(
      "Induction Coil Assembly 1800W",
    );
    await expect(page.getByText("Out of Stock")).toBeVisible();
    await expect(page.getByText("SAMPLE-IND-900")).toBeVisible();

    // Verify duplicate opening stock button is gone once configured
    await expect(page.getByTestId("detail-set-opening-stock")).toHaveCount(0);

    // Verify compatible model search finds the product on Inventory
    await page.goto("/inventory?q=SAMPLE-IND-900");
    await expect(page.getByText("Induction Coil Assembly 1800W")).toBeVisible();
    // Verify purchase cost 300 is NOT leaked in Inventory listing
    await expect(
      page.locator(`[data-product-sku="${skuText}"]`),
    ).not.toContainText("₹300");

    // Verify IndexedDB holds separate productCosts, priceHistory, stockMovements & 2 Blob photos
    const dbCheck = await page.evaluate(async (targetSku) => {
      return new Promise<{
        hasCost: boolean;
        historyCount: number;
        movementCount: number;
        photoCount: number;
      }>((resolve, reject) => {
        const req = indexedDB.open("aparts-prototype");
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction(
            [
              "catalogProducts",
              "productCosts",
              "priceHistory",
              "stockMovements",
              "productPhotos",
            ],
            "readonly",
          );
          const prodReq = tx
            .objectStore("catalogProducts")
            .index("sku")
            .get(targetSku);
          prodReq.onsuccess = () => {
            const prod = prodReq.result;
            if (!prod) {
              resolve({
                hasCost: false,
                historyCount: 0,
                movementCount: 0,
                photoCount: 0,
              });
              return;
            }
            const costReq = tx.objectStore("productCosts").get(prod.id);
            const phReq = tx
              .objectStore("priceHistory")
              .index("productId")
              .getAll(prod.id);
            const smReq = tx
              .objectStore("stockMovements")
              .index("productId")
              .getAll(prod.id);
            const photoReq = tx
              .objectStore("productPhotos")
              .index("productId")
              .getAll(prod.id);
            tx.oncomplete = () => {
              resolve({
                hasCost: costReq.result?.purchasePricePaise === 30000,
                historyCount: phReq.result.length,
                movementCount: smReq.result.length,
                photoCount: photoReq.result.length,
              });
            };
          };
        };
      });
    }, skuText!);

    expect(dbCheck).toEqual({
      hasCost: true,
      historyCount: 3, // purchase + wholesale + retail
      movementCount: 1, // separate Opening Stock operation
      photoCount: 2, // 2 compressed Blob photos persisted
    });
  });

  test("supports Save & Add Another (clean reset) and Manual Stock opening level", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/inventory/new");

    const img = await createSyntheticPng(page, "knob.png", "#7c2d12");
    await page.getByTestId("photo-gallery-button-input").setInputFiles(img);
    await expect(page.getByTestId("photo-main-meta")).toBeVisible({
      timeout: 10000,
    });
    await page.getByTestId("product-name-input").fill("Gas Valve Knob Brass");
    await page.getByTestId("section-pricing-toggle").click();
    await page.getByTestId("price-retail-input").fill("55");

    // Save & Add Another
    await page.getByTestId("product-form-save-add-another").click();
    await expect(page.getByTestId("save-add-another-banner")).toContainText(
      "Gas Valve Knob Brass",
    );
    // Confirm full clean reset (name, photo, prices cleared)
    await expect(page.getByTestId("product-name-input")).toHaveValue("");
    await expect(page.getByTestId("product-photos-empty")).toBeVisible();
    await expect(page.getByTestId("pricing-collapsed-summary")).toHaveText(
      "Prices not set",
    );

    // Second product using Manual Stock mode
    const img2 = await createSyntheticPng(page, "seal.png", "#0f766e");
    await page.getByTestId("photo-gallery-button-input").setInputFiles(img2);
    await expect(page.getByTestId("photo-main-meta")).toBeVisible({
      timeout: 10000,
    });
    await page.getByTestId("product-name-input").fill("Door Magnetic Seal");
    await page.getByTestId("section-stock-tracking-toggle").click();
    await page.getByTestId("stock-mode-manual").click();
    await expect(page.getByTestId("low-stock-threshold-input")).toHaveCount(0);
    await expect(page.getByTestId("manual-stock-info")).toBeVisible();

    await page.getByTestId("product-form-save").click();
    await expect(page.getByTestId("product-added-success-sheet")).toBeVisible({
      timeout: 10000,
    });
    await page.getByTestId("success-set-opening-stock").click();
    await page.getByTestId("opening-manual-level-very-low").click();
    await page.getByTestId("opening-stock-save").click();

    await expect(page.getByTestId("product-detail-title")).toHaveText(
      "Door Magnetic Seal",
    );
    await expect(page.getByText("Very Low")).toBeVisible();
  });

  test("preserves existing IndexedDB v1 legacy demo record during non-destructive upgrade to v2", async ({
    page,
  }) => {
    await page.goto("/logo.svg");

    // Seed a legacy v1 DB row in a fresh DB name check via browser IndexedDB API
    const preserved = await page.evaluate(async () => {
      const dbName = "aparts-prototype";
      // First delete any existing db in this isolated Playwright context and create pure v1
      await new Promise<void>((res, rej) => {
        const del = indexedDB.deleteDatabase(dbName);
        del.onsuccess = () => res();
        del.onerror = () => rej(del.error);
      });
      await new Promise<void>((res, rej) => {
        const req = indexedDB.open(dbName, 1);
        req.onupgradeneeded = () => {
          req.result.createObjectStore("demo", { keyPath: "id" });
        };
        req.onerror = () => rej(req.error);
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction("demo", "readwrite");
          tx.objectStore("demo").put({
            id: "owner",
            revision: 7,
            data: {
              products: [
                {
                  sku: "AP-9001",
                  name: "Legacy Brass Valve",
                  category: "Gas Stove",
                },
              ],
              prices: [],
              changes: [],
              draft: null,
              sales: [{ id: "legacy-sale-1" }],
            },
          });
          tx.oncomplete = () => {
            db.close();
            res();
          };
        };
      });
      return true;
    });
    expect(preserved).toBe(true);

    // Reload app -> upgrades aparts-prototype from v1 to v2 non-destructively
    await page.goto("/inventory/new");
    await page.waitForTimeout(400);

    const legacyAfter = await page.evaluate(async () => {
      return new Promise<{
        version: number;
        revision: number;
        saleId: string;
        legacyProductName: string;
        hasCatalogStore: boolean;
      }>((resolve, reject) => {
        const req = indexedDB.open("aparts-prototype");
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction("demo", "readonly");
          const getReq = tx.objectStore("demo").get("owner");
          getReq.onsuccess = () => {
            const row = getReq.result;
            resolve({
              version: db.version,
              revision: row?.revision ?? -1,
              saleId: row?.data?.sales?.[0]?.id ?? "",
              legacyProductName: row?.data?.products?.[0]?.name ?? "",
              hasCatalogStore: db.objectStoreNames.contains("catalogProducts"),
            });
            db.close();
          };
        };
      });
    });

    expect(legacyAfter).toEqual({
      version: 50, // Dexie maps user version(5) -> native IndexedDB version 50
      revision: 7,
      saleId: "legacy-sale-1",
      legacyProductName: "Legacy Brass Valve",
      hasCatalogStore: true,
    });
  });

  test("has zero horizontal overflow at 320px with Stock Tracking expanded", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto("/inventory/new");

    await page.getByTestId("section-stock-tracking-toggle").click();
    await expect(
      page.getByTestId("section-stock-tracking-content"),
    ).toBeVisible();

    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);
  });
});
