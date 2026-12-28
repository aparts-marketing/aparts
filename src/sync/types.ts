export type SyncStatus =
  | "online"
  | "offline"
  | "syncing"
  | "pending"
  | "synced"
  | "failed"
  | "conflict"
  | "local_only";

export type SimulatedNetworkState =
  | "online"
  | "offline"
  | "slow"
  | "server_unavailable";

export type SyncModule =
  | "products"
  | "inventory"
  | "purchases"
  | "sales"
  | "customers"
  | "suppliers"
  | "returns";

export type SyncOperationType =
  | "product_create"
  | "product_update"
  | "product_photo_upload"
  | "stock_adjustment"
  | "damaged_stock"
  | "purchase_record"
  | "goods_receipt"
  | "sale_invoice"
  | "customer_payment"
  | "supplier_payment"
  | "sales_return"
  | "customer_update"
  | "supplier_update";

export type OperationQueueStatus =
  | "pending"
  | "syncing"
  | "synced"
  | "failed"
  | "conflict"
  | "local_only";

export type ErrorKind = "temporary" | "permanent_validation" | "conflict";

export interface SyncOperation {
  /** Unique idempotency key — prevents duplicate invoices, payments, and stock deductions. */
  readonly operationId: string;
  readonly type: SyncOperationType;
  readonly module: SyncModule;
  readonly actionLabel: string;
  readonly entityRef: string;
  readonly createdAt: string;
  readonly deviceRef: string;
  readonly staffRef: string;
  readonly status: OperationQueueStatus;
  readonly retryCount: number;
  readonly lastAttemptAt: string | null;
  readonly nextRetryAt: string | null;
  readonly errorDescription: string | null;
  readonly errorKind: ErrorKind | null;
  /** operationIds that MUST be acknowledged before this operation runs. */
  readonly dependsOn: readonly string[];
  /** Financial & stock operations cannot be deleted unrestrictedly while pending. */
  readonly isProtectedFinancialOrStock: boolean;
  /** Optional photo upload metadata (never raw Base64 in queue logs). */
  readonly isPhotoUpload?: boolean;
  /** Human-readable conflict summary (no sensitive secrets/tokens). */
  readonly conflictDetail?: string;
}

export interface SyncAttemptRecord {
  readonly attemptId: string;
  readonly startedAt: string;
  readonly completedAt: string;
  readonly durationMs: number;
  readonly succeeded: number;
  readonly failed: number;
  readonly pending: number;
  readonly conflicts: number;
  readonly result: "success" | "partial" | "failed" | "interrupted";
  readonly summary: string;
}

export interface SyncStateSnapshot {
  version: 1;
  simulatedNetwork: SimulatedNetworkState;
  lastSuccessfulSyncAt: string | null;
  isSyncInProgress: boolean;
  operations: SyncOperation[];
  history: SyncAttemptRecord[];
  processedOperationIds: Record<string, string>;
  nextSampleSeq: number;
}

export interface StorageEstimateInfo {
  indexedDbAvailable: boolean;
  usageBytes: number | null;
  quotaBytes: number | null;
  usagePercent: number | null;
  isPersisted: boolean | null;
  estimateSupported: boolean;
  warningLevel: "ok" | "high" | "critical" | "unknown";
}

export type OfflinePermissionLevel =
  | "online"
  | "offline"
  | "pending_owner_review"
  | "server_required";

export interface OfflineCapabilityRule {
  id: string;
  operation: string;
  module: SyncModule;
  level: OfflinePermissionLevel;
  note: string;
}

export type UserRole = "owner" | "admin";
