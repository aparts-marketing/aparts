import type {
  SyncModule,
  SyncOperation,
  SyncStateSnapshot,
  UserRole,
} from "./types.ts";

export type ConflictCategory =
  | "product_info"
  | "product_pricing"
  | "stock_quantity"
  | "customer_info"
  | "supplier_info"
  | "duplicate_transaction"
  | "invoice_collision"
  | "customer_payment"
  | "sales_return";

export const CONFLICT_CATEGORY_LABELS: Record<ConflictCategory, string> = {
  product_info: "Product Information",
  product_pricing: "Product Pricing",
  stock_quantity: "Stock Quantity",
  customer_info: "Customer Information",
  supplier_info: "Supplier Information",
  duplicate_transaction: "Duplicate Transaction",
  invoice_collision: "Invoice Number Collision",
  customer_payment: "Customer Payment",
  sales_return: "Sales Return",
};

export type ConflictResolutionStatus =
  | "unresolved"
  | "pending_owner_review"
  | "deferred"
  | "resolved";

export type ConflictResolutionAction =
  | "keep_local"
  | "keep_server"
  | "merge_fields"
  | "resolve_later"
  | "mark_owner_review";

export interface ConflictFieldDiff {
  readonly key: string;
  readonly label: string;
  readonly originalValue: string;
  readonly localValue: string;
  readonly serverValue: string;
}

export interface ConflictResolutionEntry {
  readonly id: string;
  readonly action: ConflictResolutionAction;
  readonly resolvedAt: string;
  readonly resolvedByRole: UserRole;
  readonly note: string;
  readonly mergedValues?: Readonly<Record<string, string>>;
}

export interface SyncConflictRecord {
  readonly conflictId: string;
  readonly category: ConflictCategory;
  readonly module: SyncModule;
  readonly entityName: string;
  readonly entityRef: string;
  readonly localDevice: string;
  readonly localStaff: string;
  readonly localTimestamp: string;
  readonly serverDevice: string;
  readonly serverStaff: string;
  readonly serverTimestamp: string;
  readonly isFinancialOrStock: boolean;
  readonly requiresOwnerReview: boolean;
  readonly requiresBackendReconciliation: boolean;
  readonly summary: string;
  readonly fields: readonly ConflictFieldDiff[];
  readonly status: ConflictResolutionStatus;
  readonly resolutionHistory: readonly ConflictResolutionEntry[];
}

export interface MultiDeviceScenario {
  readonly id: string;
  readonly title: string;
  readonly devices: readonly string[];
  readonly description: string;
  readonly outcomeRule: string;
  readonly category: ConflictCategory;
}

export interface SyncPreferences {
  autoSync: boolean;
  syncOnReconnect: boolean;
  wifiOnlyPhotos: boolean;
  notifyOnFailure: boolean;
  pendingReminders: boolean;
  manualSyncOnly: boolean;
}

export interface SyncSafetyWarning {
  readonly id: string;
  readonly severity: "warning" | "error";
  readonly message: string;
}

/**
 * Typed future integration contracts for Codex / production backend.
 */
export interface CloudSyncApiAdapter {
  pushOperation: (
    op: SyncOperation,
  ) => Promise<
    | { status: "acknowledged"; serverRef: string; acknowledgedAt: string }
    | { status: "retryable_error"; message: string }
    | { status: "validation_error"; message: string }
    | { status: "conflict"; serverVersion: Record<string, unknown> }
  >;
  pullChangesSince: (cursor: string | null) => Promise<{
    nextCursor: string;
    events: Record<string, unknown>[];
  }>;
}

export interface SyncBackupHook {
  exportUnsyncedSnapshot: () => SyncStateSnapshot;
  getUnsyncedCount: () => number;
}

export interface SyncAuditEmitter {
  emitSyncEvent: (event: {
    eventKey: string;
    action: string;
    reference: string;
    summary: string;
  }) => void;
}
