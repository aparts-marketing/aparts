import { sampleStockProducts } from "../home/lowStockSampleData.ts";
import {
  evaluateProductStock,
  type StockAlertProduct,
} from "../home/stockAlerts.ts";

export const INVENTORY_CATEGORIES = [
  "All",
  "Pressure Cooker",
  "Gas Stove",
  "Washing Machine",
  "Refrigerator",
  "Others",
] as const;

export type InventoryCategory = (typeof INVENTORY_CATEGORIES)[number];

/**
 * Lightweight inventory item projection for the Phase 05.1 Inventory layout.
 * Intentionally excludes purchase prices and supplier costs.
 */
export interface InventoryProduct extends StockAlertProduct {
  category: Exclude<InventoryCategory, "All">;
}

const CATEGORY_BY_SKU: Record<string, Exclude<InventoryCategory, "All">> = {
  "AP-1001": "Gas Stove",
  "AP-1002": "Pressure Cooker",
  "AP-1003": "Washing Machine",
  "AP-1004": "Refrigerator",
  "AP-1005": "Pressure Cooker",
  "AP-1007": "Refrigerator",
  "AP-1008": "Gas Stove",
  "AP-1010": "Washing Machine",
  "AP-1011": "Refrigerator",
  "AP-1012": "Gas Stove",
  "AP-1013": "Pressure Cooker",
  "AP-1014": "Washing Machine",
  "AP-1015": "Refrigerator",
  "AP-1016": "Gas Stove",
};

/**
 * Isolated sample inventory catalog derived from the project's shared
 * spare-part list (never touches Dexie prototype data).
 *
 * Includes 13 active products + 1 archived product (excluded from counts).
 * "Others" intentionally has 0 items so the empty-category state is testable.
 */
export const sampleInventoryProducts: readonly InventoryProduct[] =
  sampleStockProducts.map((product) => ({
    ...product,
    category: CATEGORY_BY_SKU[product.sku] ?? "Others",
  }));

export interface InventoryFilterOptions {
  category: InventoryCategory;
  query: string;
  stockAlertsOnly?: boolean;
}

/**
 * Returns only active (non-archived) inventory products.
 */
export function getActiveInventoryProducts(
  products: readonly InventoryProduct[],
): InventoryProduct[] {
  return products.filter((p) => !p.archived);
}

/**
 * Filters and sorts active products by category, name/SKU search query, and
 * optional stock-alerts filter (reusing centralized Phase 04.4 stock rules).
 */
export function filterInventoryProducts(
  products: readonly InventoryProduct[],
  { category, query, stockAlertsOnly = false }: InventoryFilterOptions,
): InventoryProduct[] {
  const normalizedQuery = query.trim().toLowerCase();

  const matches = getActiveInventoryProducts(products).filter((product) => {
    if (stockAlertsOnly && evaluateProductStock(product) === null) {
      return false;
    }
    if (category !== "All" && product.category !== category) {
      return false;
    }
    if (normalizedQuery.length > 0) {
      const hayName = product.name.toLowerCase();
      const haySku = product.sku.toLowerCase();
      if (
        !hayName.includes(normalizedQuery) &&
        !haySku.includes(normalizedQuery)
      ) {
        return false;
      }
    }
    return true;
  });

  if (stockAlertsOnly) {
    matches.sort((a, b) => {
      const evalA = evaluateProductStock(a)!;
      const evalB = evaluateProductStock(b)!;
      if (evalA.priority !== evalB.priority) {
        return evalA.priority - evalB.priority;
      }
      if (evalA.sortOrder !== evalB.sortOrder) {
        return evalA.sortOrder - evalB.sortOrder;
      }
      const byName = a.name.localeCompare(b.name, "en");
      if (byName !== 0) return byName;
      return a.sku.localeCompare(b.sku, "en");
    });
  } else {
    matches.sort((a, b) => {
      const byName = a.name.localeCompare(b.name, "en");
      if (byName !== 0) return byName;
      return a.sku.localeCompare(b.sku, "en");
    });
  }

  return matches;
}

/**
 * Computes product counts per category chip for active products
 * (optionally narrowed to stock-alert items).
 */
export function getCategoryCounts(
  products: readonly InventoryProduct[],
  options: { stockAlertsOnly?: boolean } = {},
): Record<InventoryCategory, number> {
  const counts: Record<InventoryCategory, number> = {
    All: 0,
    "Pressure Cooker": 0,
    "Gas Stove": 0,
    "Washing Machine": 0,
    Refrigerator: 0,
    Others: 0,
  };

  for (const product of getActiveInventoryProducts(products)) {
    if (options.stockAlertsOnly && evaluateProductStock(product) === null) {
      continue;
    }
    counts.All += 1;
    counts[product.category] += 1;
  }

  return counts;
}

/**
 * Formats the product list toolbar label for the current selection.
 */
export function getToolbarLabel(
  category: InventoryCategory,
  stockAlertsOnly = false,
): string {
  if (category === "All") {
    return stockAlertsOnly ? "Stock Alerts" : "All Products";
  }
  return category;
}
