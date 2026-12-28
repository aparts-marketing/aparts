import type { InventoryProduct } from "../inventory/inventoryData.ts";
import type { BillingPriceMode } from "../inventory/productQuickActions.ts";
import type { UserRole } from "../more/menuConfig.ts";

export type { BillingPriceMode, UserRole };

export type BillingStockWarningKind =
  | "exceeds_stock"
  | "out_of_stock"
  | "negative_stock"
  | "unset_stock"
  | "missing_price";

export interface BillingStockWarning {
  kind: BillingStockWarningKind;
  message: string;
}

export interface BillingCartItem {
  /** Stable line ID (never derived from array index). */
  lineId: string;
  sku: string;
  name: string;
  category: InventoryProduct["category"];
  photo: number | string | null;
  /** Positive whole-number quantity in active bill draft. */
  quantity: number;
  /** Effective unit selling price in integer paise; null when missing (NEVER coerced to 0!). */
  unitPricePaise: number | null;
  /** True when user explicitly overrode the catalog selling price (owner only). */
  isPriceOverridden: boolean;
  /** Catalog retail selling price snapshot (null if missing). */
  catalogRetailPaise: number | null;
  /** Catalog wholesale selling price snapshot (null if missing). */
  catalogWholesalePaise: number | null;
  /** True only when user explicitly entered/confirmed ₹0 unit selling price. */
  zeroPriceConfirmed?: boolean;
}

export interface BillingDraft {
  id: string;
  priceMode: BillingPriceMode;
  items: BillingCartItem[];
  updatedAt: string;
}

export interface BillingCartTotals {
  itemCount: number;
  totalQuantity: number;
  /** Sum of priced lines in integer paise. */
  subtotalPaise: number;
  /** Count of lines whose unit selling price is still missing (null). */
  missingPriceCount: number;
  /** True only when all lines have a valid known price and qty > 0. */
  isReadyForCheckout: boolean;
}

/**
 * Future integration contracts (no mutations performed in Phase 12.1).
 */
export interface BillingIntegrationAdapters {
  /** Phase 09 Product Details hook */
  onOpenProductDetails?: (sku: string) => void;
  /** Phase 10 Stock Management read-only snapshot override */
  stockBySku?: ReadonlyMap<string, InventoryProduct["stock"]>;
  /** Phase 14 Customers & Credit checkout continuation */
  onContinueToCheckout?: (draft: BillingDraft, totals: BillingCartTotals) => void;
  /** Phase 13 Sales History link (unused until Phase 12.3) */
  onOpenSalesHistory?: () => void;
}
