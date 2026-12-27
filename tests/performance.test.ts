import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { generateStressTestProducts } from "../src/inventory/devLargeDataset.ts";
import {
  filterInventoryProducts,
  getCategoryCounts,
} from "../src/inventory/inventoryData.ts";
import { ProductObjectUrlCache } from "../src/inventory/productImageCache.ts";
import {
  chunkProductsIntoRows,
  getGridColumnCountForWidth,
  shouldVirtualizeInventory,
  VIRTUALIZATION_THRESHOLD,
} from "../src/inventory/useInventoryVirtualizer.ts";

describe("Phase 05.9 Large Product List Performance utilities", () => {
  it("deduplicates object URLs, invalidates old versions, ref-counts, and evicts LRU entries", () => {
    let nextId = 1;
    const revoked: string[] = [];
    const cache = new ProductObjectUrlCache(2, {
      createObjectURL: () => `blob:mock-${nextId++}`,
      revokeObjectURL: (url) => {
        revoked.push(url);
      },
    });

    const blobA = new Blob(["a"], { type: "image/jpeg" });
    const blobB = new Blob(["b"], { type: "image/jpeg" });
    const blobC = new Blob(["c"], { type: "image/jpeg" });

    // Deduplication
    const urlA1 = cache.acquire("AP-1", blobA, 1);
    const urlA2 = cache.acquire("AP-1", blobA, 1);
    assert.equal(urlA1, urlA2);
    assert.equal(cache.size, 1);

    // Release once keeps refCount > 0
    cache.release("AP-1", urlA1);
    assert.equal(revoked.length, 0);

    // Second release drops refCount to 0 (still cached until capacity pressure)
    cache.release("AP-1", urlA1);
    assert.equal(revoked.length, 0);

    // Add B and C (exceeds maxEntries=2) -> unreferenced AP-1 is evicted
    const urlB = cache.acquire("AP-2", blobB, 1);
    const urlC = cache.acquire("AP-3", blobC, 1);
    assert.equal(cache.size, 2);
    assert.deepEqual(revoked, [urlA1]);

    // Version bump invalidates stale unreferenced URL
    cache.release("AP-2", urlB);
    const urlB2 = cache.acquire("AP-2", blobB, 2);
    assert.notEqual(urlB2, urlB);
    assert.equal(revoked.includes(urlB), true);

    cache.release("AP-3", urlC);
    cache.release("AP-2", urlB2);
    cache.clear();
    assert.equal(cache.size, 0);
  });

  it("activates virtualization strictly at threshold and respects overrides", () => {
    assert.equal(VIRTUALIZATION_THRESHOLD, 48);
    assert.equal(shouldVirtualizeInventory(14), false);
    assert.equal(shouldVirtualizeInventory(47), false);
    assert.equal(shouldVirtualizeInventory(48), true);
    assert.equal(shouldVirtualizeInventory(5000), true);
    assert.equal(shouldVirtualizeInventory(5000, false), false);
    assert.equal(shouldVirtualizeInventory(14, true), true);
  });

  it("matches responsive grid breakpoints and preserves product order and incomplete rows", () => {
    assert.equal(getGridColumnCountForWidth(320), 2);
    assert.equal(getGridColumnCountForWidth(430), 2);
    assert.equal(getGridColumnCountForWidth(768), 3);
    assert.equal(getGridColumnCountForWidth(1024), 4);
    assert.equal(getGridColumnCountForWidth(1280), 5);
    assert.equal(getGridColumnCountForWidth(1536), 6);

    const fiveItems = [1, 2, 3, 4, 5];
    assert.deepEqual(chunkProductsIntoRows(fiveItems, 2), [
      [1, 2],
      [3, 4],
      [5],
    ]);
    assert.deepEqual(chunkProductsIntoRows([], 3), []);
  });

  it("filters and counts 100, 500, 1,000, and 5,000 synthetic products accurately", () => {
    for (const count of [100, 500, 1000, 5000]) {
      const items = generateStressTestProducts(count);
      assert.equal(items.length, count);

      const allCounts = getCategoryCounts(items);
      assert.equal(allCounts.All, count);

      const allSorted = filterInventoryProducts(items, {
        category: "All",
        query: "",
      });
      assert.equal(allSorted.length, count);

      const alertCounts = getCategoryCounts(items, { stockAlertsOnly: true });
      const alertSorted = filterInventoryProducts(items, {
        category: "All",
        query: "",
        stockAlertsOnly: true,
      });
      assert.equal(alertSorted.length, alertCounts.All);
    }
  });
});
