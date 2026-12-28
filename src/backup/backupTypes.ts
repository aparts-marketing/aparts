export type BackupModuleId =
  | "products_categories"
  | "inventory_stock"
  | "customers_payments"
  | "suppliers_purchases"
  | "sales_returns"
  | "damaged_stock"
  | "shop_settings"
  | "activity_history"
  | "pending_sync";

export type BackupMode = "full" | "custom";

export interface BackupModuleDescriptor {
  readonly id: BackupModuleId;
  readonly label: string;
  readonly description: string;
  readonly available: boolean;
  readonly recordCount: number;
  readonly estimatedBytes: number;
  readonly unavailableReason?: string;
}

/**
 * Optional typed adapter for Phase 20 pending sync data.
 * Phase 21.1 does not recreate Phase 20 or require it at runtime.
 */
export interface BackupPendingSyncAdapter {
  getPendingCount: () => number;
  getPendingRecords: () => readonly Record<string, unknown>[];
}

export interface BackupFilePayload {
  readonly backupId: string;
  readonly appVersion: string;
  readonly schemaVersion: string;
  readonly createdAt: string;
  readonly mode: BackupMode;
  readonly isDemoData: boolean;
  readonly selectedModules: readonly BackupModuleId[];
  readonly recordCounts: Readonly<Partial<Record<BackupModuleId, number>>>;
  readonly totalRecords: number;
  readonly excludedSensitiveKeys: readonly string[];
  readonly warning: string;
  readonly records: Readonly<
    Partial<Record<BackupModuleId, readonly Record<string, unknown>[]>>
  >;
}

export type BackupOperationType = "export" | "import" | "restore" | "recovery";

export type BackupReminderFrequency = "daily" | "weekly" | "monthly";

export interface BackupReminderPreferences {
  readonly enabled: boolean;
  readonly frequency: BackupReminderFrequency;
}

export interface BackupHistoryEntry {
  readonly backupId: string;
  readonly filename: string;
  readonly createdAt: string;
  readonly mode: BackupMode;
  readonly operationType?: BackupOperationType;
  readonly selectedModules: readonly BackupModuleId[];
  readonly totalRecords: number;
  readonly sizeBytes: number;
  readonly status: "completed" | "failed";
  readonly hasLocalSnapshot?: boolean;
  readonly note?: string;
}

export interface BackupExportProgress {
  phase: "idle" | "collecting" | "sanitizing" | "building" | "downloading" | "success" | "error";
  percent: number;
  message: string;
}

export interface BackupSummarySnapshot {
  readonly lastBackupAt: string | null;
  readonly lastBackupStatus: "never" | "completed" | "failed";
  readonly totalAvailableRecords: number;
  readonly totalEstimatedBytes: number;
  readonly unsyncedCount: number | null;
  readonly modules: readonly BackupModuleDescriptor[];
  readonly history: readonly BackupHistoryEntry[];
}
