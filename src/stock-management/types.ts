import type { ManualStockLevel, TrackedStock } from "../home/stockAlerts.ts";

export type StockPermissionRole = "owner" | "employee" | "viewer";

export interface StockManagedProduct {
  sku: string;
  name: string;
  category: string;
  photo: number | string | null;
  unit: string;
  stock: TrackedStock;
  /** Units currently held separately in damaged quarantine. */
  damagedQty: number;
  archived?: boolean;
}

export type AdjustmentType = "add" | "remove" | "set_count" | "set_manual";

export const ADJUSTMENT_TYPE_LABELS: Readonly<Record<AdjustmentType, string>> = {
  add: "Add Stock",
  remove: "Remove Stock",
  set_count: "Set Physical Count",
  set_manual: "Update Manual Status",
};

export const ADJUSTMENT_REASONS = [
  "Physical Count",
  "Found Stock",
  "Missing / Misplaced",
  "Breakage / Handling",
  "Opening Correction",
  "Supplier Discrepancy",
  "Other",
] as const;

export type AdjustmentReason = (typeof ADJUSTMENT_REASONS)[number];

export interface StockAdjustmentRecord {
  id: string;
  reference: string;
  operationId: string;
  sku: string;
  productName: string;
  category: string;
  photo: number | string | null;
  unit: string;
  type: AdjustmentType;
  reason: string;
  notes: string;
  beforeStock: TrackedStock;
  afterStock: TrackedStock;
  /** Signed piece delta for counted stock; strictly null for manual stock. */
  quantityDelta: number | null;
  actor: string;
  actorRole: StockPermissionRole;
  timestamp: string;
  isNegativeResult: boolean;
}

export type DamagedStockStatus =
  | "quarantined"
  | "partially_resolved"
  | "resolved";

export const DAMAGED_STATUS_LABELS: Readonly<
  Record<DamagedStockStatus, string>
> = {
  quarantined: "Quarantined",
  partially_resolved: "Partially Resolved",
  resolved: "Resolved",
};

export const DAMAGE_REASONS = [
  "Transit Damage",
  "Shop Handling",
  "Manufacturing Defect",
  "Water / Moisture",
  "Customer Return Damage",
  "Other",
] as const;

export type DamageReason = (typeof DAMAGE_REASONS)[number];

export type DamageResolutionAction = "repair" | "scrap" | "supplier_return";

export const DAMAGE_ACTION_LABELS: Readonly<
  Record<DamageResolutionAction, string>
> = {
  repair: "Restore to Sellable",
  scrap: "Dispose / Write off",
  supplier_return: "Return to Supplier",
};

export interface DamagePhotoItem {
  id: string;
  dataUrl: string;
  caption?: string;
}

export interface DamageResolutionEntry {
  id: string;
  operationId: string;
  action: DamageResolutionAction;
  quantity: number;
  date: string;
  notes: string;
  inspectionConfirmed?: boolean;
  dispatchReference?: string;
  actor: string;
  actorRole: StockPermissionRole;
  timestamp: string;
}

export interface DamagedStockRecord {
  id: string;
  reference: string;
  operationId: string;
  sku: string;
  productName: string;
  category: string;
  photo: number | string | null;
  unit: string;
  trackingMode: "counted" | "manual";
  /** Initial damaged quantity recorded. */
  quantity: number;
  /** Unresolved units still held in damaged quarantine. */
  remainingDamagedQty: number;
  repairedQty: number;
  scrappedQty: number;
  returnedQty: number;
  damageDate: string;
  reason: string;
  notes: string;
  photos: DamagePhotoItem[];
  status: DamagedStockStatus;
  history: DamageResolutionEntry[];
  actor: string;
  actorRole: StockPermissionRole;
  timestamp: string;
}

export type StockMovementType =
  | "opening_stock"
  | "purchase_received"
  | "sale"
  | "sales_return"
  | "purchase_return"
  | "stock_added"
  | "stock_removed"
  | "physical_count_correction"
  | "damaged_stock"
  | "stock_restoration"
  | "manual_status_change";

export const STOCK_MOVEMENT_LABELS: Readonly<
  Record<StockMovementType, string>
> = {
  opening_stock: "Opening Stock",
  purchase_received: "Purchase Received",
  sale: "Sales",
  sales_return: "Sales Returns",
  purchase_return: "Purchase Returns",
  stock_added: "Stock Added",
  stock_removed: "Stock Removed",
  physical_count_correction: "Physical Count Correction",
  damaged_stock: "Damaged Stock",
  stock_restoration: "Stock Restoration",
  manual_status_change: "Manual Status Change",
};

export type StockMovementSource =
  | "opening"
  | "purchase"
  | "sales"
  | "sales_return"
  | "purchase_return"
  | "stock_adjustment"
  | "damaged_stock"
  | "reconciliation";

export interface StockMovementRecord {
  id: string;
  reference: string;
  sourceReference: string;
  operationId: string;
  type: StockMovementType;
  source: StockMovementSource;
  sku: string;
  productName: string;
  category: string;
  photo: number | string | null;
  unit: string;
  previousStock: TrackedStock;
  /** Positive piece count added to sellable stock; null for manual or zero-impact entries. */
  stockIn: number | null;
  /** Positive piece count removed from sellable stock; null for manual or zero-impact entries. */
  stockOut: number | null;
  updatedStock: TrackedStock;
  /** False for quarantine settlement notes (scrap/supplier return) that do not deduct sellable stock a second time. */
  affectsSellableStock: boolean;
  /** Marks fictional seed movements coming from unavailable external modules (Purchases, Sales, Opening). */
  isSampleExternal?: boolean;
  reason: string;
  notes: string;
  actor: string;
  actorRole: StockPermissionRole;
  timestamp: string;
}

export interface ReconciliationDraftItem {
  sku: string;
  /** Physical count entered as a whole number string for counted products. */
  countedInput?: string;
  /** New manual level selected for manual products. */
  manualLevel?: ManualStockLevel;
  reason: string;
  notes?: string;
}

export interface ReconciliationPreviewRow {
  sku: string;
  productName: string;
  category: string;
  photo: number | string | null;
  unit: string;
  recordedStock: TrackedStock;
  physicalStock: TrackedStock;
  /** Signed difference (physical - recorded) for counted stock; null for manual stock. */
  difference: number | null;
  isNegativeRecorded: boolean;
  status: "excess" | "shortage" | "manual_change" | "match" | "invalid";
  error?: string;
}

export interface ApplyReconciliationInput {
  operationId: string;
  entries: ReconciliationDraftItem[];
  actor: string;
  actorRole: StockPermissionRole;
  timestamp?: string;
}

export type StockManagementTab =
  | "adjustments"
  | "damaged"
  | "movements"
  | "reconciliation";

export type StockManagementInitialAction =
  | "none"
  | "new_adjustment"
  | "record_damage"
  | "view_movements";

export interface StockManagementState {
  products: StockManagedProduct[];
  adjustments: StockAdjustmentRecord[];
  damages: DamagedStockRecord[];
  movements: StockMovementRecord[];
  processedOperationIds: string[];
  nextAdjSeq: number;
  nextDmgSeq: number;
  nextMovSeq: number;
}

export interface StockAdjustmentInput {
  operationId: string;
  sku: string;
  type: AdjustmentType;
  /** Whole positive number string for counted stock modes. */
  quantityInput?: string;
  /** Required when type === "set_manual". */
  manualLevel?: ManualStockLevel;
  reason: string;
  notes?: string;
  confirmNegative?: boolean;
  actor: string;
  actorRole: StockPermissionRole;
  timestamp?: string;
}

export interface RecordDamageInput {
  operationId: string;
  sku: string;
  quantity: number;
  damageDate: string;
  reason: string;
  notes?: string;
  photos?: DamagePhotoItem[];
  confirmNegative?: boolean;
  actor: string;
  actorRole: StockPermissionRole;
  timestamp?: string;
}

export interface ResolveDamageInput {
  operationId: string;
  damageId: string;
  action: DamageResolutionAction;
  quantity: number;
  date: string;
  notes?: string;
  inspectionConfirmed?: boolean;
  dispatchReference?: string;
  actor: string;
  actorRole: StockPermissionRole;
  timestamp?: string;
}

export interface StockManagementCallbacks {
  onStockAdjusted?: (
    record: StockAdjustmentRecord,
    updatedProduct: StockManagedProduct,
  ) => void;
  onDamageRecorded?: (
    record: DamagedStockRecord,
    updatedProduct: StockManagedProduct,
  ) => void;
  onDamageResolved?: (
    record: DamagedStockRecord,
    entry: DamageResolutionEntry,
    updatedProduct: StockManagedProduct,
  ) => void;
  onMovementRecorded?: (movement: StockMovementRecord) => void;
  onReconciliationApplied?: (
    adjustments: StockAdjustmentRecord[],
    movements: StockMovementRecord[],
  ) => void;
  onOpenProduct?: (sku: string) => void;
  onBack?: () => void;
}
