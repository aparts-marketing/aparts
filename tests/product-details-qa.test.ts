import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { recordToEditFormValues } from "../src/product-details/editProductUtils.ts";
import { createProductDetailsPreviewRepository } from "../src/product-details/productDetailsRepository.ts";
import type { ProductHistoryEntry } from "../src/product-details/productHistoryTypes.ts";
import {
  DEFAULT_HISTORY_FILTERS,
  filterAndSortHistoryEntries,
  formatHistoryAmount,
  formatPriceDifference,
} from "../src/product-details/productHistoryUtils.ts";
import {
  calculateProfitMargin,
  formatOptionalPrice,
} from "../src/product-details/productDetailsUtils.ts";
import { sampleProductDetailsList } from "../src/product-details/sampleProductDetails.ts";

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

describe("Phase 09.4 — Final QA Edge Cases & Performance", () => {
  it("handles large monetary values, ₹0 selling price margin divide-by-zero, and null vs 0 cleanly", () => {
    assert.equal(formatOptionalPrice(null), "Not set");
    assert.equal(formatOptionalPrice(undefined), "Not set");
    assert.equal(formatOptionalPrice(0), "₹0");
    assert.equal(formatHistoryAmount(999999999), "₹99,99,999.99");
    assert.equal(formatPriceDifference(10000000, 12500000), "+₹25,000");

    // Genuine ₹0 selling price must NOT divide by zero; employee always gets null
    const zeroMargin = calculateProfitMargin(5000, 0, "owner");
    assert.equal(zeroMargin?.marginPercent, null);
    assert.equal(zeroMargin?.isLoss, true);
    assert.equal(zeroMargin?.profitPaise, -5000);
    assert.equal(calculateProfitMargin(5000, 12000, "admin"), null);
  });

  it("handles minimum-info product, unknown SKU lookup, and long names/notes safely", () => {
    const storage = createMemoryStorage();
    const repo = createProductDetailsPreviewRepository({
      storage,
      seed: sampleProductDetailsList,
    });

    assert.equal(repo.getProductBySku("DOES-NOT-EXIST"), null);
    assert.equal(repo.getProductBySku("   "), null);
    assert.deepEqual(repo.getHistoryForSku("DOES-NOT-EXIST"), []);

    const minProduct = repo.getProductBySku("AP-1015")!;
    assert.ok(minProduct);

    const longName =
      "Industrial Heavy-Duty Double-Bearing Washing Machine Motor Assembly 220V 50Hz High-Torque Copper Winding";
    const values = {
      ...recordToEditFormValues(minProduct, "owner"),
      name: longName,
      description: "Extended specification note ".repeat(20).trim(),
    };
    const saved = repo.saveProductEdit({
      sku: "AP-1015",
      values,
      role: "owner",
      operationId: "qa-long-name",
    });
    assert.equal(saved.record.product.name, longName);
    assert.equal(saved.record.product.sku, "AP-1015");
    assert.equal(saved.record.product.id, minProduct.product.id);
  });

  it("prevents duplicate history entries on retried operationId and keeps SKU/stock untouched", () => {
    const storage = createMemoryStorage();
    const repo = createProductDetailsPreviewRepository({
      storage,
      seed: sampleProductDetailsList,
    });
    const before = repo.getProductBySku("AP-1001")!;
    const values = {
      ...recordToEditFormValues(before, "owner"),
      retailPrice: "285",
    };

    repo.saveProductEdit({
      sku: "AP-1001",
      values,
      role: "owner",
      operationId: "qa-idemp-1",
      timestamp: "2026-12-28T04:00:00.000Z",
    });
    // Retry with same operationId -> deduplicated, never duplicates price_updated
    repo.saveProductEdit({
      sku: "AP-1001",
      values,
      role: "owner",
      operationId: "qa-idemp-1",
      timestamp: "2026-12-28T04:00:00.000Z",
    });

    const matches = repo
      .getHistoryForSku("AP-1001")
      .filter((e) => e.id === "rec-price-qa-idemp-1-retail");
    assert.equal(matches.length, 1);

    const after = repo.getProductBySku("AP-1001")!;
    assert.equal(after.product.sku, before.product.sku);
    assert.deepEqual(after.product.stock, before.product.stock);
  });

  it("filters, privacy-projects, and sorts a 500-entry history dataset quickly", () => {
    const large: ProductHistoryEntry[] = Array.from(
      { length: 500 },
      (_, idx) => ({
        id: `perf-${idx}`,
        sku: "AP-1001",
        activityType:
          idx % 5 === 0
            ? "price_updated"
            : idx % 3 === 0
              ? "purchase_received"
              : "sale_completed",
        timestamp: new Date(
          Date.UTC(2026, 0, 1 + (idx % 360), idx % 24, idx % 60),
        ).toISOString(),
        referenceNumber: `REF-${1000 + idx}`,
        source: "sample",
        priceType: idx % 5 === 0 ? "purchase" : null,
        previousPricePaise: idx % 5 === 0 ? 15000 : null,
        newPricePaise: idx % 5 === 0 ? 16000 : null,
        unitRatePaise: 15000,
        totalAmountPaise: 30000,
        isOwnerOnlyFinancial: idx % 5 === 0 || idx % 3 === 0,
      }),
    );

    const start = performance.now();
    const res = filterAndSortHistoryEntries(
      large,
      { ...DEFAULT_HISTORY_FILTERS, searchQuery: "REF-12" },
      "admin",
      "2026-12-28T04:00:00.000Z",
    );
    const elapsedMs = performance.now() - start;

    assert.ok(res.entries.length > 0);
    // ZERO purchase price updates may appear in employee results
    assert.equal(
      res.entries.some(
        (e) => e.activityType === "price_updated" && e.priceType === "purchase",
      ),
      false,
    );
    assert.ok(
      elapsedMs < 200,
      `Expected < 200ms, got ${elapsedMs.toFixed(1)}ms`,
    );
  });

  it("handles storage quota failure gracefully without corrupting state or creating orphan history", () => {
    let failWrites = false;
    const base = createMemoryStorage();
    const storage = {
      getItem: (k: string) => base.getItem(k),
      setItem: (k: string, v: string) => {
        if (failWrites) throw new Error("QuotaExceededError");
        base.setItem(k, v);
      },
      removeItem: (k: string) => base.removeItem(k),
    };
    const repo = createProductDetailsPreviewRepository({
      storage,
      seed: sampleProductDetailsList,
    });
    const before = repo.getProductBySku("AP-1001")!;
    failWrites = true;

    assert.throws(() =>
      repo.saveProductEdit({
        sku: "AP-1001",
        values: {
          ...recordToEditFormValues(before, "owner"),
          name: "Should Not Persist",
        },
        role: "owner",
        operationId: "qa-quota-1",
      }),
    );

    assert.equal(
      repo.getProductBySku("AP-1001")!.product.name,
      before.product.name,
    );
    assert.equal(
      repo.getHistoryForSku("AP-1001").some((e) => e.id.includes("qa-quota-1")),
      false,
    );
  });
});
