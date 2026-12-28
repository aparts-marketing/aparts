import {
  sampleInventoryProducts,
  type InventoryProduct,
} from "../../inventory/inventoryData.ts";
import {
  buildProductSearchIndex,
  rankSearchResults,
  type SearchableProduct,
} from "../../inventory/productSearch.ts";
import { SAMPLE_PURCHASE_BILLS } from "../../suppliers/data/sampleSupplierTransactions.ts";
import type { PurchaseCatalogItem } from "../types/purchase.ts";

/**
 * Computes each SKU's latest known unit purchase rate (integer paise) strictly
 * for the authorized Owner workflow by reading existing sample purchase bills.
 */
function buildLastPurchaseRateMap(): Map<string, number> {
  const latest = new Map<string, { date: string; ratePaise: number }>();
  for (const bill of SAMPLE_PURCHASE_BILLS) {
    for (const line of bill.lines) {
      const key = line.sku.toUpperCase();
      const prev = latest.get(key);
      if (!prev || bill.billDate >= prev.date) {
        latest.set(key, { date: bill.billDate, ratePaise: line.unitCostPaise });
      }
    }
  }
  const map = new Map<string, number>();
  for (const [key, val] of latest.entries()) {
    map.set(key, val.ratePaise);
  }
  return map;
}

function summarizeStock(product: InventoryProduct): string {
  if (product.stock.mode === "manual") {
    return `Manual: ${product.stock.level}`;
  }
  return `${product.stock.qty} pcs in stock`;
}

/**
 * Builds the read-only purchase product catalog from existing inventory sample data
 * plus any preview products created inline inside the current session.
 *
 * Intentionally avoids modifying shared Dexie catalog or inventory source files.
 */
export function buildPurchaseCatalogItems(
  extraPreviewProducts: readonly PurchaseCatalogItem[] = [],
  includePurchaseRates = true,
  products: readonly InventoryProduct[] = sampleInventoryProducts,
): PurchaseCatalogItem[] {
  const rates = includePurchaseRates ? buildLastPurchaseRateMap() : null;
  const base: PurchaseCatalogItem[] = products
    .filter((p) => !p.archived)
    .map((p) => ({
      sku: p.sku,
      name: p.name,
      category: p.category,
      photo: p.photo,
      brand: p.brand,
      modelNumber: p.modelNumber,
      compatibleModels:
        typeof p.compatibleModels === "string"
          ? [p.compatibleModels]
          : p.compatibleModels,
      capacity: p.capacity,
      size: p.size,
      material: p.material,
      stockSummary: summarizeStock(p),
      lastPurchaseRatePaise: rates?.get(p.sku.toUpperCase()) ?? null,
      archived: p.archived,
    }));

  // Also include distinct spare parts that appear in Phase 11.2 purchase bills
  // so owners can quickly pick realistic items (e.g. Mixer Grinder Motor 750W).
  const seenSkus = new Set(products.map((b) => b.sku.toUpperCase()));
  for (const bill of SAMPLE_PURCHASE_BILLS) {
    for (const line of bill.lines) {
      const key = line.sku.toUpperCase();
      if (seenSkus.has(key)) continue;
      seenSkus.add(key);
      base.push({
        sku: line.sku,
        name: line.name,
        category: "Spare Parts",
        photo: typeof line.photoIndex === "number" ? line.photoIndex : null,
        stockSummary: "Stock not set",
        lastPurchaseRatePaise: rates?.get(key) ?? null,
      });
    }
  }

  for (const extra of extraPreviewProducts) {
    const key = extra.sku.toUpperCase();
    if (seenSkus.has(key)) continue;
    seenSkus.add(key);
    base.unshift(extra);
  }

  return base;
}

/**
 * Reuses the existing APARTS `ProductSearchEngine` (`buildProductSearchIndex` +
 * `rankSearchResults`) in read-only mode to search by name, SKU, brand, model,
 * compatible models, category, and specifications.
 */
export function searchPurchaseCatalog(
  items: readonly PurchaseCatalogItem[],
  query: string,
): PurchaseCatalogItem[] {
  const trimmed = query.trim();
  if (!trimmed) {
    return [...items].sort((a, b) => a.name.localeCompare(b.name, "en"));
  }

  // Augment searchable product fields with category so searching "Pressure Cooker" works cleanly.
  const searchable: (SearchableProduct & { _source: PurchaseCatalogItem })[] =
    items.map((item) => ({
      sku: item.sku,
      name: item.name,
      brand: item.brand,
      modelNumber: item.modelNumber,
      compatibleModels: item.compatibleModels,
      capacity: item.capacity,
      size: item.size,
      material: item.material,
      _source: item,
    }));

  const index = buildProductSearchIndex(searchable);
  const ranked = rankSearchResults(index, trimmed);
  const seen = new Set<string>();
  const results: PurchaseCatalogItem[] = [];
  for (const r of ranked) {
    seen.add(r.product._source.sku.toUpperCase());
    results.push(r.product._source);
  }

  // Category fallback match appended after direct/fuzzy ProductSearchEngine matches.
  const lower = trimmed.toLowerCase();
  for (const item of items) {
    const key = item.sku.toUpperCase();
    if (seen.has(key)) continue;
    if (item.category.toLowerCase().includes(lower)) {
      results.push(item);
    }
  }

  return results;
}
