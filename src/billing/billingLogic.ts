import {
  sampleInventoryProducts,
  type InventoryCategory,
  type InventoryProduct,
} from "../inventory/inventoryData.ts";
import {
  buildProductSearchIndex,
  rankSearchResults,
} from "../inventory/productSearch.ts";
import { formatProductStockStatus } from "../inventory/StockStatusFormatter.ts";
import { formatINRPaise } from "../home/CurrencyFormatter.ts";
import { parseOptionalPriceToPaise } from "../products/productPricing.ts";
import type {
  BillingCartItem,
  BillingCartTotals,
  BillingDraft,
  BillingPriceMode,
  BillingStockWarning,
  UserRole,
} from "./types.ts";

/**
 * Isolated draft storage key strictly separate from posted sales and Dexie DB.
 */
export const BILLING_DRAFT_STORAGE_KEY = "aparts.billing.draft.v1";

function createId(prefix: string): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function createEmptyBillingDraft(
  priceMode: BillingPriceMode = "retail",
): BillingDraft {
  return {
    id: createId("bill-draft"),
    priceMode,
    items: [],
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Returns active (non-archived) inventory products, optionally applying
 * Phase 10 read-only stock snapshot overrides without mutating the source array.
 */
export function getActiveBillingProducts(
  source: readonly InventoryProduct[] = sampleInventoryProducts,
  stockOverride?: ReadonlyMap<string, InventoryProduct["stock"]>,
): InventoryProduct[] {
  const result: InventoryProduct[] = [];
  for (const product of source) {
    if (product.archived) continue;
    if (stockOverride?.has(product.sku)) {
      result.push({ ...product, stock: stockOverride.get(product.sku)! });
    } else {
      result.push(product);
    }
  }
  return result;
}

/**
 * Reuses existing APARTS smart & fuzzy search utilities (`ProductSearchEngine`)
 * to filter active products by name, SKU, brand, model, compatible models, specs,
 * and optional category filter (category filter runs BEFORE fuzzy search).
 */
export function searchBillingProducts(
  activeProducts: readonly InventoryProduct[],
  query: string,
  category: InventoryCategory = "All",
): InventoryProduct[] {
  const byCategory =
    category === "All"
      ? activeProducts
      : activeProducts.filter((p) => p.category === category);

  const trimmed = query.trim();
  if (!trimmed) {
    return [...byCategory].sort((a, b) => a.name.localeCompare(b.name, "en"));
  }

  const index = buildProductSearchIndex(byCategory);
  return rankSearchResults(index, trimmed).map((entry) => entry.product);
}

/**
 * Returns the applicable catalog selling price for the chosen billing mode.
 * Never substitutes purchase cost and never coerces missing (`null`) to `0`.
 */
export function getCatalogSellingPricePaise(
  product: Pick<InventoryProduct, "retailPricePaise" | "wholesalePricePaise">,
  mode: BillingPriceMode,
): number | null {
  return mode === "retail"
    ? product.retailPricePaise
    : product.wholesalePricePaise;
}

export function formatBillingPrice(paise: number | null): string {
  if (paise === null) return "—";
  return formatINRPaise(paise);
}

/**
 * Evaluates non-destructive stock & pricing warnings for a cart line.
 * Never invents quantities for manual status-only products and never mutates inventory.
 */
export function evaluateCartItemWarnings(
  item: BillingCartItem,
  product: InventoryProduct | undefined,
): BillingStockWarning[] {
  const warnings: BillingStockWarning[] = [];

  if (item.unitPricePaise === null) {
    warnings.push({
      kind: "missing_price",
      message: "Selling price missing — enter price manually.",
    });
  }

  if (!product) return warnings;

  const status = formatProductStockStatus(product);
  if (!status.isConfigured) {
    warnings.push({
      kind: "unset_stock",
      message: "Opening stock not set.",
    });
    return warnings;
  }

  if (status.isNegative) {
    warnings.push({
      kind: "negative_stock",
      message: `Negative stock (${status.label}) — review required.`,
    });
    return warnings;
  }

  if (status.trackingMode === "counted") {
    const avail =
      product.stock.mode === "counted" && typeof product.stock.qty === "number"
        ? Math.trunc(product.stock.qty)
        : 0;
    if (avail === 0) {
      warnings.push({
        kind: "out_of_stock",
        message: "Out of stock (0 pcs available).",
      });
    } else if (item.quantity > avail) {
      warnings.push({
        kind: "exceeds_stock",
        message: `Requested ${item.quantity}, only ${avail} ${avail === 1 ? "pc" : "pcs"} available.`,
      });
    }
  } else if (status.manualLevel === "Out of Stock") {
    warnings.push({
      kind: "out_of_stock",
      message: "Marked Out of Stock (manual level).",
    });
  }

  return warnings;
}

/**
 * Adds a product to the cart (increments quantity when already present — no duplicate rows).
 */
export function addProductToCart(
  items: readonly BillingCartItem[],
  product: InventoryProduct,
  priceMode: BillingPriceMode,
): BillingCartItem[] {
  const existingIdx = items.findIndex(
    (item) => item.sku.toLowerCase() === product.sku.toLowerCase(),
  );
  if (existingIdx >= 0) {
    return items.map((item, idx) =>
      idx === existingIdx
        ? { ...item, quantity: item.quantity + 1 }
        : item,
    );
  }

  const unitPricePaise = getCatalogSellingPricePaise(product, priceMode);
  const newItem: BillingCartItem = {
    lineId: createId("line"),
    sku: product.sku,
    name: product.name,
    category: product.category,
    photo: product.photo,
    quantity: 1,
    unitPricePaise,
    isPriceOverridden: false,
    catalogRetailPaise: product.retailPricePaise,
    catalogWholesalePaise: product.wholesalePricePaise,
    zeroPriceConfirmed: false,
  };
  return [...items, newItem];
}

/**
 * Recalculates cart item prices when switching between Retail and Wholesale.
 * Preserves authorized manual overrides only if `keepOverrides` is true.
 */
export function recalculateCartForPriceMode(
  items: readonly BillingCartItem[],
  nextMode: BillingPriceMode,
  options: { keepOverrides?: boolean } = {},
): BillingCartItem[] {
  return items.map((item) => {
    if (options.keepOverrides && item.isPriceOverridden) {
      return item;
    }
    const nextPrice =
      nextMode === "retail"
        ? item.catalogRetailPaise
        : item.catalogWholesalePaise;
    return {
      ...item,
      unitPricePaise: nextPrice,
      isPriceOverridden: false,
      zeroPriceConfirmed: false,
    };
  });
}

/**
 * Only authorized Owner role may manually override selling prices.
 */
export function canOverrideBillingPrice(role: UserRole): boolean {
  return role === "owner";
}

export function parseBillingUnitPriceInput(raw: string): {
  valid: boolean;
  paise: number | null;
  error?: string;
} {
  const res = parseOptionalPriceToPaise(raw);
  if (res.status === "empty") return { valid: true, paise: null };
  if (res.status === "invalid") {
    return { valid: false, paise: null, error: res.error };
  }
  return { valid: true, paise: res.paise };
}

export function calculateBillingTotals(
  items: readonly BillingCartItem[],
): BillingCartTotals {
  let totalQuantity = 0;
  let subtotalPaise = 0;
  let missingPriceCount = 0;

  for (const item of items) {
    const qty = Math.max(0, Math.trunc(item.quantity));
    totalQuantity += qty;
    if (item.unitPricePaise === null) {
      missingPriceCount += 1;
    } else {
      subtotalPaise += qty * item.unitPricePaise;
    }
  }

  return {
    itemCount: items.length,
    totalQuantity,
    subtotalPaise,
    missingPriceCount,
    isReadyForCheckout: items.length > 0 && missingPriceCount === 0,
  };
}

export function loadBillingDraft(): BillingDraft {
  if (typeof window === "undefined") return createEmptyBillingDraft();
  try {
    const raw = window.localStorage.getItem(BILLING_DRAFT_STORAGE_KEY);
    if (!raw) return createEmptyBillingDraft();
    const parsed = JSON.parse(raw) as Partial<BillingDraft>;
    if (
      parsed &&
      (parsed.priceMode === "retail" || parsed.priceMode === "wholesale") &&
      Array.isArray(parsed.items)
    ) {
      return {
        id: typeof parsed.id === "string" ? parsed.id : createId("bill-draft"),
        priceMode: parsed.priceMode,
        items: parsed.items,
        updatedAt:
          typeof parsed.updatedAt === "string"
            ? parsed.updatedAt
            : new Date().toISOString(),
      };
    }
  } catch {
    // Ignore storage read issues
  }
  return createEmptyBillingDraft();
}

export function saveBillingDraft(draft: BillingDraft): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      BILLING_DRAFT_STORAGE_KEY,
      JSON.stringify({ ...draft, updatedAt: new Date().toISOString() }),
    );
  } catch {
    // Ignore quota failures
  }
}

export function clearBillingDraftStorage(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(BILLING_DRAFT_STORAGE_KEY);
  } catch {
    // Ignore
  }
}
