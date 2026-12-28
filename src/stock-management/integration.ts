import type {
  DamagedStockRecord,
  DamageResolutionEntry,
  StockAdjustmentRecord,
  StockManagedProduct,
  StockManagementInitialAction,
  StockManagementTab,
  StockMovementRecord,
  StockPermissionRole,
} from "./types.ts";

/** Launch parameters accepted by Inventory, Phase 09 Product Details, and deep links. */
export interface StockManagementLaunchParams {
  tab?: StockManagementTab;
  sku?: string | null;
  action?: StockManagementInitialAction;
}

/** Contract for Phase 09 Product Details buttons opening stock workflows with a preselected SKU. */
export interface ProductDetailsStockBridge {
  openAdjustStock: (sku: string) => void;
  openRecordDamage: (sku: string) => void;
  openMovementHistory: (sku: string) => void;
}

/** Contract for Inventory list & quick-action sync after atomic stock mutations. */
export interface InventoryStockBridge {
  getProductStockSnapshot: (sku: string) => StockManagedProduct | null;
  onStockChanged?: (
    updatedProduct: StockManagedProduct,
    movement: StockMovementRecord,
  ) => void;
  onAdjustmentRecorded?: (record: StockAdjustmentRecord) => void;
  onDamageChanged?: (
    record: DamagedStockRecord,
    resolution?: DamageResolutionEntry,
  ) => void;
}

/** Contract for Phase 11 Purchases to emit atomic stock-in/return events into movement history. */
export interface PurchaseStockEvent {
  operationId: string;
  reference: string;
  type: "purchase_received" | "purchase_return";
  sku: string;
  quantity: number;
  reason: string;
  notes?: string;
  actor: string;
  actorRole: StockPermissionRole;
  timestamp: string;
}

/** Contract for future Billing & Sales to emit atomic sale/return events into movement history. */
export interface SalesStockEvent {
  operationId: string;
  reference: string;
  type: "sale" | "sales_return";
  sku: string;
  quantity: number;
  reason: string;
  notes?: string;
  actor: string;
  actorRole: StockPermissionRole;
  timestamp: string;
}

/** Parse optional URL search params (e.g. ?tab=movements&sku=AP-1002&action=record_damage). */
export function parseStockLaunchParams(search: string): StockManagementLaunchParams {
  const params = new URLSearchParams(search);
  const rawTab = params.get("tab");
  const validTabs: StockManagementTab[] = [
    "adjustments",
    "damaged",
    "movements",
    "reconciliation",
  ];
  const rawAction = params.get("action");
  const validActions: StockManagementInitialAction[] = [
    "none",
    "new_adjustment",
    "record_damage",
    "view_movements",
  ];
  return {
    tab: validTabs.includes(rawTab as StockManagementTab)
      ? (rawTab as StockManagementTab)
      : undefined,
    sku: params.get("sku")?.trim() || null,
    action: validActions.includes(rawAction as StockManagementInitialAction)
      ? (rawAction as StockManagementInitialAction)
      : undefined,
  };
}
