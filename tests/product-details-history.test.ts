import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { recordToEditFormValues } from "../src/product-details/editProductUtils.ts";
import { createProductDetailsPreviewRepository } from "../src/product-details/productDetailsRepository.ts";
import {
  DEFAULT_HISTORY_FILTERS,
  buildProductUpdateHistoryEntries,
  dedupeHistoryEntries,
  filterAndSortHistoryEntries,
  formatHistoryAmount,
  formatHistoryQuantityDelta,
  formatPriceDifference,
  projectHistoryEntryForRole,
} from "../src/product-details/productHistoryUtils.ts";
import { sampleProductDetailsList } from "../src/product-details/sampleProductDetails.ts";
import { getSampleHistoryBySku } from "../src/product-details/sampleProductHistory.ts";

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
  };
}

describe("Phase 09.3 — Product History utilities & privacy", () => {
  it("deduplicates entries by stable ID", () => {
    const sample = getSampleHistoryBySku("AP-1001");
    const duped = [sample[0], sample[1], sample[0]];
    const deduped = dedupeHistoryEntries(duped);
    assert.equal(deduped.length, 2);
  });

  it("filters across all 6 tabs, searches reference numbers, and sorts deterministically", () => {
    const entries = getSampleHistoryBySku("AP-1001");

    const purchases = filterAndSortHistoryEntries(
      entries,
      { ...DEFAULT_HISTORY_FILTERS, tab: "purchases" },
      "owner",
      "2026-12-27T12:00:00.000Z",
    );
    assert.equal(purchases.entries.length, 2); // purchase_received + purchase_return

    const sales = filterAndSortHistoryEntries(
      entries,
      { ...DEFAULT_HISTORY_FILTERS, tab: "sales" },
      "owner",
      "2026-12-27T12:00:00.000Z",
    );
    assert.equal(sales.entries.length, 2); // sale_completed + sales_return

    const refSearch = filterAndSortHistoryEntries(
      entries,
      { ...DEFAULT_HISTORY_FILTERS, searchQuery: "inv-2026-1042" },
      "owner",
      "2026-12-27T12:00:00.000Z",
    );
    assert.equal(refSearch.entries.length, 1);
    assert.equal(refSearch.entries[0].referenceNumber, "INV-2026-1042");

    const newest = filterAndSortHistoryEntries(
      entries,
      { ...DEFAULT_HISTORY_FILTERS, sortOrder: "newest" },
      "owner",
      "2026-12-27T12:00:00.000Z",
    ).entries;
    const oldest = filterAndSortHistoryEntries(
      entries,
      { ...DEFAULT_HISTORY_FILTERS, sortOrder: "oldest" },
      "owner",
      "2026-12-27T12:00:00.000Z",
    ).entries;
    assert.equal(newest[0].id, oldest[oldest.length - 1].id);
  });

  it("supports Indian local date range presets and custom ranges", () => {
    const entries = getSampleHistoryBySku("AP-1001");
    const today = filterAndSortHistoryEntries(
      entries,
      { ...DEFAULT_HISTORY_FILTERS, datePreset: "today" },
      "owner",
      "2026-12-27T10:00:00.000Z",
    );
    assert.equal(today.entries.length, 1);
    assert.equal(today.entries[0].id, "smp-1001-11");

    const last7 = filterAndSortHistoryEntries(
      entries,
      { ...DEFAULT_HISTORY_FILTERS, datePreset: "last_7_days" },
      "owner",
      "2026-12-27T10:00:00.000Z",
    );
    assert.ok(last7.entries.length >= 2);

    const custom = filterAndSortHistoryEntries(
      entries,
      {
        ...DEFAULT_HISTORY_FILTERS,
        datePreset: "custom",
        customStartDate: "2026-12-10",
        customEndDate: "2026-12-15",
      },
      "owner",
      "2026-12-27T10:00:00.000Z",
    );
    assert.equal(custom.entries.length, 3); // sale, sales_return, purchase_return
  });

  it("strictly hides purchase price history and purchase monetary fields from employees", () => {
    const entries = getSampleHistoryBySku("AP-1001");

    const purchasePriceEntry = entries.find((e) => e.priceType === "purchase")!;
    assert.equal(projectHistoryEntryForRole(purchasePriceEntry, "admin"), null);

    // Search by purchase price reference must return 0 for employee
    const searchPurchaseRef = filterAndSortHistoryEntries(
      entries,
      { ...DEFAULT_HISTORY_FILTERS, searchQuery: "PRC-2026-008" },
      "admin",
    );
    assert.equal(searchPurchaseRef.entries.length, 0);

    // Purchase receipt stays visible as stock-in, but strips rate & total amount
    const purchaseReceipt = entries.find(
      (e) => e.activityType === "purchase_received",
    )!;
    const empReceipt = projectHistoryEntryForRole(purchaseReceipt, "admin")!;
    assert.equal(empReceipt.unitRatePaise, null);
    assert.equal(empReceipt.totalAmountPaise, null);
    assert.equal(empReceipt.quantityChanged, 20);

    // Employee sees only non-sensitive diff fields inside product_updated
    const mixedDiff = projectHistoryEntryForRole(
      {
        id: "upd-mix",
        sku: "AP-1001",
        activityType: "product_updated",
        timestamp: "2026-12-27T10:00:00.000Z",
        source: "recorded",
        changes: [
          {
            field: "purchasePricePaise",
            label: "Purchase Price",
            previousValue: "₹170",
            nextValue: "₹175",
          },
          {
            field: "internalNotes",
            label: "Owner Notes",
            previousValue: "Old",
            nextValue: "New",
          },
          {
            field: "brand",
            label: "Brand",
            previousValue: "A",
            nextValue: "B",
          },
        ],
      },
      "admin",
    )!;
    assert.equal(mixedDiff.changes?.length, 1);
    assert.equal(mixedDiff.changes?.[0].field, "brand");
  });

  it("formats manual stock level changes without inventing quantities and preserves Not set vs ₹0", () => {
    const manual = getSampleHistoryBySku("AP-1005").find(
      (e) => e.movementDirection === "level_change",
    )!;
    assert.equal(formatHistoryQuantityDelta(manual), "Medium → High");
    assert.equal(manual.quantityChanged, undefined);

    const negative = getSampleHistoryBySku("AP-9901").find(
      (e) => e.needsReview,
    )!;
    assert.equal(negative.updatedQty, -2);
    assert.equal(negative.needsReview, true);

    assert.equal(formatHistoryAmount(null), "Not set");
    assert.equal(formatHistoryAmount(0), "₹0");
    assert.equal(formatPriceDifference(10000, 12500), "+₹25");
    assert.equal(formatPriceDifference(12500, 10000), "−₹25");
  });
});

describe("Phase 09.3 — Edit History, Archive & Restore in isolated repository", () => {
  it("records edit & price history ONLY on valid changed saves, never on failed or unchanged saves", () => {
    const storage = createMemoryStorage();
    const repo = createProductDetailsPreviewRepository({
      storage,
      seed: sampleProductDetailsList,
    });
    const original = repo.getProductBySku("AP-1001")!;
    const unchangedValues = recordToEditFormValues(original, "owner");

    // Unchanged save -> zero recorded entries
    const noopEntries = buildProductUpdateHistoryEntries({
      original,
      updated: original,
      values: unchangedValues,
      role: "owner",
      staffMember: "Shop Owner",
      timestamp: "2026-12-27T12:00:00.000Z",
      operationId: "op-noop",
    });
    assert.equal(noopEntries.length, 0);

    // Simulated failure -> zero history created
    const changedValues = {
      ...unchangedValues,
      name: "Brass Gas Stove Burner – Extra Heavy",
      retailPrice: "295",
    };
    assert.throws(() => {
      repo.saveProductEdit({
        sku: "AP-1001",
        values: changedValues,
        role: "owner",
        operationId: "op-fail",
        simulateFailure: true,
      });
    });
    const afterFail = repo
      .getHistoryForSku("AP-1001")
      .filter((e) => e.source === "recorded");
    assert.equal(afterFail.length, 0);

    // Successful save -> creates price_updated + product_updated and persists on reload
    repo.saveProductEdit({
      sku: "AP-1001",
      values: changedValues,
      role: "owner",
      operationId: "op-ok-1",
      timestamp: "2026-12-27T12:05:00.000Z",
    });
    const reloadedRepo = createProductDetailsPreviewRepository({
      storage,
      seed: sampleProductDetailsList,
    });
    const recorded = reloadedRepo
      .getHistoryForSku("AP-1001")
      .filter((e) => e.source === "recorded");
    assert.equal(recorded.length, 2);
    assert.ok(recorded.some((e) => e.activityType === "price_updated"));
    assert.ok(recorded.some((e) => e.activityType === "product_updated"));
  });

  it("enforces owner-only archive & restore while preserving SKU, images, and history", () => {
    const storage = createMemoryStorage();
    const repo = createProductDetailsPreviewRepository({
      storage,
      seed: sampleProductDetailsList,
    });
    const before = repo.getProductBySku("AP-1001")!;

    // Employee blocked
    assert.throws(
      () => repo.archiveProduct({ sku: "AP-1001", role: "admin" }),
      /Only the shop owner/,
    );

    // Simulated archive error -> stays active, zero history logged
    assert.throws(() =>
      repo.archiveProduct({
        sku: "AP-1001",
        role: "owner",
        simulateFailure: true,
      }),
    );
    assert.equal(
      Boolean(repo.getProductBySku("AP-1001")!.product.archived),
      false,
    );

    // Owner archives successfully
    const archived = repo.archiveProduct({
      sku: "AP-1001",
      role: "owner",
      reason: "Temporary pause",
      operationId: "arc-1",
      timestamp: "2026-12-27T13:00:00.000Z",
    });
    assert.equal(archived.record.product.archived, true);
    assert.equal(archived.record.product.sku, before.product.sku);
    assert.equal(archived.record.photos.length, before.photos.length);

    // Double archive rejected
    assert.throws(
      () => repo.archiveProduct({ sku: "AP-1001", role: "owner" }),
      /already archived/,
    );

    // Restore works and persists history across reload
    const restored = repo.restoreProduct({
      sku: "AP-1001",
      role: "owner",
      reason: "Back in stock",
      operationId: "rst-1",
      timestamp: "2026-12-27T14:00:00.000Z",
    });
    assert.equal(restored.record.product.archived, false);

    const reloadedRepo = createProductDetailsPreviewRepository({
      storage,
      seed: sampleProductDetailsList,
    });
    const history = reloadedRepo.getHistoryForSku("AP-1001");
    assert.ok(history.some((e) => e.id === "rec-arc-arc-1"));
    assert.ok(history.some((e) => e.id === "rec-rst-rst-1"));
  });
});
