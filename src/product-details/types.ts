import type { ProductPhotoItem } from "../image-viewer/photoViewer.ts";
import type { InventoryProduct } from "../inventory/inventoryData.ts";
import type { PriceDisplayMode } from "../inventory/priceVisibility.ts";
import type { UserRole } from "../more/menuConfig.ts";
import type { ProductHistoryEntry } from "./productHistoryTypes.ts";

export type ProductSyncStatus = "local" | "synced" | "pending" | "offline";

export interface ProductDynamicAttributeItem {
  key: string;
  label: string;
  value: string;
  unit?: string | null;
}

/**
 * Owner-only confidential fields separated from ordinary catalog projections.
 * Never included in employee views, DOM nodes, tooltips, or aria-labels.
 */
export interface ProductOwnerOnlyDetails {
  /** Manual reference purchase cost in integer paise; null = Not set (never 0). */
  purchasePricePaise: number | null;
  /** Optional owner-only internal notes (e.g., supplier shelf or inspection note). */
  internalNotes?: string | null;
}

/**
 * Unified read-only view model for the Product Details screen.
 * Built from existing InventoryProduct / CatalogProductRecord without altering
 * shared schemas or inventing unsupported attributes.
 */
export interface ProductDetailsRecord {
  product: InventoryProduct;
  /** Optional display unit of measurement (e.g. "pcs", "nos", "set"). */
  unit?: string | null;
  /** Optional manufacturer part number when recorded. */
  partNumber?: string | null;
  /** Optional MRP in integer paise when supported/recorded; null = omitted/Not set. */
  mrpPaise?: number | null;
  /** Optional plain-text product description. */
  description?: string | null;
  /** Ordered product gallery photos (falls back to product.photo sprite). */
  photos: readonly ProductPhotoItem[];
  /** Resolved dynamic category-specific specification entries. */
  dynamicAttributes: readonly ProductDynamicAttributeItem[];
  /** Optional owner-only purchase cost and internal notes. */
  ownerOnly?: ProductOwnerOnlyDetails | null;
  /** Optional local sync state (never claims "synced" without server ack). */
  syncStatus?: ProductSyncStatus | null;
  /** Optional internal reference (UUID or local ref). */
  productReference?: string | null;
  /** Optional real creation timestamp (ISO or epoch ms). */
  createdAt?: string | number | null;
  /** Optional real modification timestamp (ISO or epoch ms). */
  updatedAt?: string | number | null;
  /** Optional public/non-sensitive notes visible to authorized staff. */
  publicNotes?: string | null;
  /** Optional flag indicating whether this record comes from sample preview data. */
  isSampleData?: boolean;
}

export interface ProductDetailsActionHandlers {
  onBack?: () => void;
  onEditProduct?: (product: InventoryProduct) => void;
  onAddToBill?: (product: InventoryProduct) => void;
  onNewPurchase?: (product: InventoryProduct) => void;
  onAdjustStock?: (product: InventoryProduct) => void;
  onMarkDamaged?: (product: InventoryProduct) => void;
  onViewHistory?: (product: InventoryProduct) => void;
  onViewStockHistory?: (product: InventoryProduct) => void;
  onArchiveOrRestore?: (product: InventoryProduct) => void;
  /** Async or sync owner-only archive confirmation callback (throws or rejects on error). */
  onConfirmArchive?: (
    product: InventoryProduct,
    reason: string,
  ) => void | Promise<void>;
  /** Async or sync owner-only restore confirmation callback (throws or rejects on error). */
  onConfirmRestore?: (
    product: InventoryProduct,
    reason: string,
  ) => void | Promise<void>;
  /** Optional navigation handler for original transaction routes when implemented. */
  onNavigateOriginalTransaction?: (route: string) => void;
}

export interface ProductDetailsScreenProps {
  record: ProductDetailsRecord | null;
  role: UserRole;
  priceDisplayMode: PriceDisplayMode;
  hideFinancialAmounts?: boolean;
  loading?: boolean;
  errorMessage?: string | null;
  requestedSku?: string;
  draftQty?: number;
  onRetry?: () => void;
  onBack?: () => void;
  actions?: ProductDetailsActionHandlers;
  /** Optional Phase 09.3 product history entries (sample + recorded). */
  historyEntries?: readonly ProductHistoryEntry[];
  historyLoading?: boolean;
  historyError?: string | null;
  onRetryHistory?: () => void;
}

export interface MarginCalculationResult {
  /** Margin amount in integer paise (selling - purchase). */
  profitPaise: number;
  /** Margin percentage relative to selling price (rounded to 1 decimal), or null if selling <= 0. */
  marginPercent: number | null;
  /** True when selling price is strictly below purchase cost. */
  isLoss: boolean;
}
