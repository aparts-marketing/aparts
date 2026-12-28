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
] as const;

test.describe("Phase 09.3 — Product History & Actions (Isolated Preview)", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(`${PREVIEW_URL}?sku=AP-1001`);
    await page.evaluate(() => {
      window.localStorage.removeItem("aparts.preview.product-details.v1");
      window.localStorage.removeItem("aparts.preview.product-history.v1");
    });
    await page.reload();
  });

  test("filters history tabs, searches references, opens activity detail, and closes on browser Back while keeping filters", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.getByTestId("pd-history-section")).toBeVisible();

    // Filter to Sales tab -> 2 sample entries
    await page.getByTestId("pd-history-tab-sales").click();
    await expect(page.getByTestId("pd-history-count")).toHaveText("2");

    // Search specific reference
    await page.getByTestId("pd-history-search").fill("INV-2026-1042");
    await expect(page.getByTestId("pd-history-count")).toHaveText("1");

    // Open Activity Detail modal -> verify details -> browser Back closes modal & keeps filter!
    await page.getByTestId("pd-history-item-smp-1001-06").click();
    await expect(page.getByTestId("pd-activity-detail-modal")).toBeVisible();
    await expect(page.getByTestId("pd-activity-detail-modal")).toContainText(
      "Demo Repair Works",
    );

    await page.goBack();
    await expect(page.getByTestId("pd-activity-detail-modal")).toHaveCount(0);
    await expect(page.getByTestId("pd-history-search")).toHaveValue(
      "INV-2026-1042",
    );
    await expect(page.getByTestId("pd-history-count")).toHaveText("1");

    // Clear filters -> restores full list
    await page.getByTestId("pd-history-clear-filters").click();
    await expect(page.getByTestId("pd-history-search")).toHaveValue("");
    await expect(page.getByTestId("pd-history-count")).toHaveText("11");
  });

  test("enforces strict Employee privacy, handles manual/negative/empty history, and records Edit Product history", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 900 });

    // Owner sees purchase price change & purchase amount
    await page.getByTestId("pd-history-tab-price_changes").click();
    await expect(page.getByTestId("pd-history-count")).toHaveText("2");

    // Employee sees ONLY retail price change (purchase price entry completely excluded)
    await page.getByTestId("preview-role-admin").click();
    await expect(page.getByTestId("pd-history-count")).toHaveText("1");
    await expect(page.getByTestId("pd-history-section")).not.toContainText(
      "Purchase Price",
    );
    await expect(page.getByTestId("pd-history-section")).not.toContainText(
      "PRC-2026-008",
    );
    await expect(page.getByTestId("pd-action-archive_restore")).toHaveCount(0);

    // Search for hidden purchase ref yields 0
    await page.getByTestId("pd-history-tab-all").click();
    await page.getByTestId("pd-history-search").fill("PRC-2026-008");
    await expect(page.getByTestId("pd-history-count")).toHaveText("0");
    await page.getByTestId("pd-history-clear-filters").click();

    // Switch to Owner, edit Retail Price -> creates recorded price_updated history across reload
    await page.getByTestId("preview-role-owner").click();
    await page.getByTestId("pd-edit-header-button").click();
    await page.getByTestId("edit-retail-price-input").fill("295");
    await page.getByTestId("edit-save-button").click();
    await expect(
      page.getByTestId("pd-history-tab-price_changes"),
    ).toBeVisible();
    await page.getByTestId("pd-history-tab-price_changes").click();
    await expect(page.getByTestId("pd-history-count")).toHaveText("3");
    await page.reload();
    await page.getByTestId("pd-history-tab-price_changes").click();
    await expect(page.getByTestId("pd-history-count")).toHaveText("3");

    // Manual stock (AP-1005) shows Medium → High (no fictional piece counts)
    await page.getByTestId("preview-product-select").selectOption("AP-1005");
    await expect(page.getByTestId("pd-history-section")).toContainText(
      "Medium → High",
    );

    // Negative stock (AP-9901) displays Review Required
    await page.getByTestId("preview-product-select").selectOption("AP-9901");
    await expect(page.getByTestId("pd-history-section")).toContainText(
      "Review Required",
    );

    // Empty history (AP-9902) displays honest empty state
    await page.getByTestId("preview-product-select").selectOption("AP-9902");
    await expect(page.getByTestId("pd-history-empty")).toBeVisible();
  });

  test("handles owner-only Archive & Restore with failure recovery, confirmation details, and persistence", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });

    // Trigger Archive modal -> verify name, SKU, stock info
    await page.getByTestId("pd-action-archive_restore").click();
    await expect(page.getByTestId("pd-archive-confirm-modal")).toBeVisible();
    await expect(page.getByTestId("pd-archive-confirm-modal")).toContainText(
      "AP-1001",
    );
    await expect(page.getByTestId("pd-archive-stock-info")).toContainText(
      "24 pcs",
    );

    // Simulated error keeps modal open with inline error
    await page.getByTestId("pd-archive-cancel-btn").click();
    await page.getByTestId("preview-simulate-save-error").check();
    await page.getByTestId("pd-action-archive_restore").click();
    await page.getByTestId("pd-archive-confirm-btn").click();
    await expect(page.getByTestId("pd-archive-error")).toBeVisible();
    await expect(page.getByTestId("pd-product-status")).toContainText("Active");

    // Uncheck simulated error -> confirm archive -> persists across reload
    await page.getByTestId("pd-archive-cancel-btn").click();
    await page.getByTestId("preview-simulate-save-error").uncheck();
    await page.getByTestId("pd-action-archive_restore").click();
    await page.getByTestId("pd-archive-reason-input").fill("Seasonal pause");
    await page.getByTestId("pd-archive-confirm-btn").click();
    await expect(page.getByTestId("pd-product-status")).toContainText(
      "Archived",
    );
    await expect(page.getByTestId("preview-toast")).toContainText("archived");
    await page.reload();
    await expect(page.getByTestId("pd-product-status")).toContainText(
      "Archived",
    );
    await expect(page.getByTestId("pd-history-section")).toContainText(
      "Seasonal pause",
    );

    // Restore product -> returns to Active
    await page.getByTestId("pd-action-archive_restore").click();
    await page.getByTestId("pd-archive-confirm-btn").click();
    await expect(page.getByTestId("pd-product-status")).toContainText("Active");
    await expect(page.getByTestId("pd-history-section")).toContainText(
      "Product restored",
    );
  });

  test("renders Product History cleanly with zero horizontal page overflow across 320px to 1440px", async ({
    page,
  }) => {
    for (const vp of VIEWPORTS) {
      await page.setViewportSize(vp);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1,
      );
      expect(overflow, `History overflow at ${vp.width}x${vp.height}`).toBe(
        false,
      );
    }
  });
});
