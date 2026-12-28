import type { UserRole } from "../more/menuConfig.ts";
import type { InventoryProduct } from "./inventoryData.ts";
import {
  formatPieces,
  formatProductStockStatus,
} from "./StockStatusFormatter.ts";

export type ProductQuickActionId =
  | "view_details"
  | "add_to_bill"
  | "edit_product"
  | "adjust_stock"
  | "update_price"
  | "archive_product";

export type ProductQuickActionIconId =
  | "eye"
  | "shopping-cart"
  | "pencil"
  | "package-open"
  | "indian-rupee"
  | "archive";

export type ProductQuickActionTone = "default" | "brand" | "warning";

export type BillingPriceMode = "retail" | "wholesale";

export interface ProductQuickActionAvailability {
  allowed: boolean;
  /** Human-readable reason shown when disabled. */
  disabledReason: string | null;
  /** Subtle informational note shown when enabled (e.g., manual price entry reminder). */
  note: string | null;
}

export interface ProductQuickActionConfig {
  id: ProductQuickActionId;
  label: string;
  icon: ProductQuickActionIconId;
  tone: ProductQuickActionTone;
  allowedRoles: readonly UserRole[];
  dividerBefore: boolean;
  disabled: boolean;
  disabledReason: string | null;
  note: string | null;
  /** True when the underlying workflow form/mutation is not wired yet. */
  comingSoon: boolean;
  /** True when this action opens a local confirmation preview even without a live backend/mutation. */
  hasPreviewDialog: boolean;
}

export interface ProductQuickActionHandlers {
  onViewDetails?: (product: InventoryProduct) => void;
  onAddToBill?: (product: InventoryProduct, replace?: boolean) => void;
  onEditProduct?: (product: InventoryProduct, replace?: boolean) => void;
  onAdjustStock?: (
    product: InventoryProduct,
    replaceSheetEntry?: boolean,
  ) => void;
  onUpdatePrice?: (product: InventoryProduct, replace?: boolean) => void;
  onConfirmArchive?: (product: InventoryProduct) => void;
}

export interface ProductQuickActionsOptions {
  /** Current preview or signed-in role; defaults to "owner". */
  role?: UserRole;
  /** Existing quantity of this product already in the active billing draft. */
  draftQty?: number;
  /** Active billing draft mode (retail or wholesale) when checking missing price notes. */
  draftMode?: BillingPriceMode;
  /** Wired live workflow handlers; omitted handlers stay honestly marked "Coming soon". */
  handlers?: ProductQuickActionHandlers;
}

/**
 * Determines the stock adjustment action label based on the product's
 * tracking mode and opening stock configuration. Never converts tracking modes.
 */
export function getStockActionLabel(product: InventoryProduct): string {
  const status = formatProductStockStatus(product);
  if (!status.isConfigured) return "Set Opening Stock";
  if (status.trackingMode === "manual") return "Update Stock Level";
  return "Adjust Stock";
}

/**
 * Evaluates Phase 05.7 Add to Bill safeguards using centralized Phase 05.6
 * stock formatting logic.
 *
 * - Counted: blocks zero stock, negative stock review, unconfigured stock,
 *   and quantities already exhausted by the active billing draft.
 * - Manual: allows High, Medium, Low, Very Low; blocks Out of Stock & unset;
 *   never infers an available piece quantity.
 * - Missing selling price: preserves manual price entry flow without ever
 *   substituting purchase cost.
 */
export function getAddToBillAvailability(
  product: InventoryProduct,
  draftQty = 0,
  draftMode?: BillingPriceMode,
): ProductQuickActionAvailability {
  const status = formatProductStockStatus(product);
  const safeDraftQty = Number.isFinite(draftQty)
    ? Math.max(0, Math.trunc(draftQty))
    : 0;

  if (!status.isConfigured) {
    return {
      allowed: false,
      disabledReason: "Set opening stock first",
      note: null,
    };
  }

  if (status.isNegative) {
    return {
      allowed: false,
      disabledReason: "Review required before billing",
      note: null,
    };
  }

  if (status.trackingMode === "counted") {
    const rawQty =
      product.stock.mode === "counted" && typeof product.stock.qty === "number"
        ? Math.trunc(product.stock.qty)
        : 0;

    if (rawQty === 0) {
      return {
        allowed: false,
        disabledReason: "Out of Stock",
        note: null,
      };
    }

    if (safeDraftQty >= rawQty) {
      return {
        allowed: false,
        disabledReason: `All ${formatPieces(rawQty)} already in draft`,
        note: null,
      };
    }
  } else if (status.manualLevel === "Out of Stock") {
    return {
      allowed: false,
      disabledReason: "Out of Stock",
      note: null,
    };
  }

  // Selling-price missing reminder (never blocks, never substitutes cost)
  const needsManualPrice =
    draftMode === "retail"
      ? product.retailPricePaise === null
      : draftMode === "wholesale"
        ? product.wholesalePricePaise === null
        : product.retailPricePaise === null &&
          product.wholesalePricePaise === null;

  const notes: string[] = [];
  if (safeDraftQty > 0) {
    notes.push(`${formatPieces(safeDraftQty)} already in draft`);
  }
  if (needsManualPrice) {
    notes.push("Enter selling price manually");
  }

  return {
    allowed: true,
    disabledReason: null,
    note: notes.length > 0 ? notes.join(" · ") : null,
  };
}

/**
 * Centralized Phase 05.7 Quick Actions configuration shared across mobile
 * bottom sheet and desktop contextual popover menu.
 *
 * Exact order:
 * 1. View Details
 * 2. Add to Bill (owner only, subtle teal emphasis)
 * 3. Edit Product
 * 4. Adjust Stock / Update Stock Level / Set Opening Stock
 * 5. Update Price / Update Selling Prices
 * 6. Archive Product (owner only, separated by divider, warning tone)
 */
export function getProductQuickActions(
  product: InventoryProduct,
  options: ProductQuickActionsOptions = {},
): readonly ProductQuickActionConfig[] {
  const { role = "owner", draftQty = 0, draftMode, handlers = {} } = options;

  const addToBill = getAddToBillAvailability(product, draftQty, draftMode);
  const stockLabel = getStockActionLabel(product);
  const priceLabel =
    role === "owner" ? "Update Price" : "Update Selling Prices";

  const hasAddToBillHandler = Boolean(handlers.onAddToBill);
  const hasEditHandler = Boolean(handlers.onEditProduct);
  const hasAdjustStockHandler = Boolean(handlers.onAdjustStock);
  const hasUpdatePriceHandler = Boolean(handlers.onUpdatePrice);

  const allActions: ProductQuickActionConfig[] = [
    {
      id: "view_details",
      label: "View Details",
      icon: "eye",
      tone: "default",
      allowedRoles: ["owner", "admin"],
      dividerBefore: false,
      disabled: false,
      disabledReason: null,
      note: null,
      comingSoon: false,
      hasPreviewDialog: false,
    },
    {
      id: "add_to_bill",
      label: "Add to Bill",
      icon: "shopping-cart",
      tone: "brand",
      allowedRoles: ["owner"],
      dividerBefore: false,
      disabled: !addToBill.allowed || !hasAddToBillHandler,
      disabledReason: !addToBill.allowed
        ? addToBill.disabledReason
        : !hasAddToBillHandler
          ? "Coming soon"
          : null,
      note: addToBill.allowed ? addToBill.note : null,
      comingSoon: addToBill.allowed && !hasAddToBillHandler,
      hasPreviewDialog: false,
    },
    {
      id: "edit_product",
      label: "Edit Product",
      icon: "pencil",
      tone: "default",
      allowedRoles: ["owner", "admin"],
      dividerBefore: false,
      disabled: !hasEditHandler,
      disabledReason: !hasEditHandler ? "Coming soon" : null,
      note: null,
      comingSoon: !hasEditHandler,
      hasPreviewDialog: false,
    },
    {
      id: "adjust_stock",
      label: stockLabel,
      icon: "package-open",
      tone: "default",
      allowedRoles: ["owner", "admin"],
      dividerBefore: false,
      disabled: !hasAdjustStockHandler,
      disabledReason: !hasAdjustStockHandler ? "Coming soon" : null,
      note: null,
      comingSoon: !hasAdjustStockHandler,
      hasPreviewDialog: false,
    },
    {
      id: "update_price",
      label: priceLabel,
      icon: "indian-rupee",
      tone: "default",
      allowedRoles: ["owner", "admin"],
      dividerBefore: false,
      disabled: !hasUpdatePriceHandler,
      disabledReason: !hasUpdatePriceHandler ? "Coming soon" : null,
      note: null,
      comingSoon: !hasUpdatePriceHandler,
      hasPreviewDialog: false,
    },
    {
      id: "archive_product",
      label: "Archive Product",
      icon: "archive",
      tone: "warning",
      allowedRoles: ["owner"],
      dividerBefore: true,
      disabled: false,
      disabledReason: null,
      note: handlers.onConfirmArchive ? null : "Confirmation preview",
      comingSoon: false,
      hasPreviewDialog: true,
    },
  ];

  return allActions.filter((action) => action.allowedRoles.includes(role));
}
