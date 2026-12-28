import type { BackupFilePayload, BackupModuleId } from "./backupTypes.ts";

export type RestoreMode = "merge" | "replace";

export type RestoreConflictStrategy =
  | "keep_existing"
  | "use_backup"
  | "skip";

export type RestoreStep =
  | "select"
  | "validate"
  | "preview"
  | "confirm"
  | "result";

export interface RestoreValidationIssue {
  readonly severity: "error" | "warning";
  readonly code: string;
  readonly message: string;
  readonly moduleId?: string;
}

export interface RestoreValidationReport {
  readonly valid: boolean;
  readonly issues: readonly RestoreValidationIssue[];
  readonly payload: BackupFilePayload | null;
  readonly unsupportedModules: readonly string[];
  readonly availableModules: readonly BackupModuleId[];
  readonly totalRecordsInFile: number;
}

export interface ModuleRestorePlan {
  readonly moduleId: BackupModuleId;
  readonly label: string;
  readonly existingCount: number;
  readonly backupCount: number;
  readonly newCount: number;
  readonly conflictCount: number;
  readonly isFinancialOrStock: boolean;
}

export interface RestorePlanSummary {
  readonly modules: readonly ModuleRestorePlan[];
  readonly totalBackupRecords: number;
  readonly totalNewRecords: number;
  readonly totalConflicts: number;
  readonly relationshipWarnings: readonly string[];
  readonly canProceed: boolean;
}

export interface PreRestoreSnapshot {
  readonly snapshotId: string;
  readonly createdAt: string;
  readonly sizeBytes?: number;
  readonly recordCount?: number;
  readonly label?: string;
  readonly store: Readonly<Record<string, readonly Record<string, unknown>[]>>;
}

export interface RestoreExecutionResult {
  readonly ok: boolean;
  readonly message: string;
  readonly completedAt: string;
  readonly mode: RestoreMode;
  readonly conflictStrategy: RestoreConflictStrategy;
  readonly snapshotId: string | null;
  readonly restoredCount: number;
  readonly skippedCount: number;
  readonly conflictsResolvedCount: number;
  readonly failedCount: number;
  readonly modulesTouched: readonly BackupModuleId[];
}
