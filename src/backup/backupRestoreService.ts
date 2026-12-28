import { BACKUP_SCHEMA_VERSION } from "./backupExportService.ts";
import { saveRecoverySnapshot } from "./backupPhase213Service.ts";
import type {
  ModuleRestorePlan,
  PreRestoreSnapshot,
  RestoreConflictStrategy,
  RestoreExecutionResult,
  RestoreMode,
  RestorePlanSummary,
  RestoreValidationIssue,
  RestoreValidationReport,
} from "./backupRestoreTypes.ts";
import type { BackupFilePayload, BackupModuleId } from "./backupTypes.ts";

/** Maximum accepted JSON backup size (10 MB). */
export const MAX_BACKUP_FILE_BYTES = 10 * 1024 * 1024;

export const SUPPORTED_SCHEMA_VERSIONS: readonly string[] = [
  BACKUP_SCHEMA_VERSION,
];

/** Isolated demo storage keys (NEVER modifies live Dexie DB or business modules). */
export const RESTORE_DEMO_STORE_KEY = "aparts.backup.restoredDemo.v1";
export const PRE_RESTORE_SNAPSHOT_KEY = "aparts.backup.preRestoreSnapshot.v1";

const KNOWN_MODULES: ReadonlySet<string> = new Set<BackupModuleId>([
  "products_categories",
  "inventory_stock",
  "customers_payments",
  "suppliers_purchases",
  "sales_returns",
  "damaged_stock",
  "shop_settings",
  "activity_history",
  "pending_sync",
]);

const MODULE_LABELS: Record<BackupModuleId, string> = {
  products_categories: "Products & Categories",
  inventory_stock: "Inventory & Stock Movements",
  customers_payments: "Customers & Credit Payments",
  suppliers_purchases: "Suppliers & Purchases",
  sales_returns: "Sales & Returns",
  damaged_stock: "Damaged Stock",
  shop_settings: "Shop Settings",
  activity_history: "Activity History",
  pending_sync: "Pending Sync Operations",
};

const FINANCIAL_OR_STOCK_MODULES: ReadonlySet<BackupModuleId> = new Set([
  "inventory_stock",
  "customers_payments",
  "suppliers_purchases",
  "sales_returns",
  "damaged_stock",
]);

/** Dependency rules preventing broken related data selections. */
const MODULE_DEPENDENCIES: Partial<Record<BackupModuleId, readonly BackupModuleId[]>> = {
  inventory_stock: ["products_categories"],
  damaged_stock: ["products_categories"],
};

const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function hasUnsafeKeyDeep(rawJsonText: string): boolean {
  // Fast safe check before walking parsed objects (JSON.parse strips raw __proto__ assignment on prototype chain in some engines)
  return /"(__proto__|constructor|prototype)"\s*:/.test(rawJsonText);
}

function getRecordStableKey(
  moduleId: BackupModuleId,
  rec: Record<string, unknown>,
  fallbackIdx: number,
): string {
  const candidates = [
    rec.id,
    rec.operationId,
    rec.invoiceNumber,
    rec.returnRef,
    rec.returnNumber,
    rec.billNumber,
    rec.receiptNumber,
    rec.reference,
    rec.backupId,
    rec.key,
    moduleId === "products_categories" ? rec.sku : undefined,
    moduleId === "inventory_stock" && rec.recordType === "stock_state"
      ? `stock:${String(rec.sku ?? "")}`
      : undefined,
  ];
  for (const c of candidates) {
    if (typeof c === "string" && c.trim() !== "") return c.trim();
    if (typeof c === "number" && Number.isFinite(c)) return String(c);
  }
  return `__idx_${fallbackIdx}`;
}

export function validateBackupJson(
  rawText: string,
  fileSizeBytes: number,
): RestoreValidationReport {
  const issues: RestoreValidationIssue[] = [];

  if (!rawText || rawText.trim() === "") {
    return {
      valid: false,
      issues: [
        {
          severity: "error",
          code: "EMPTY_FILE",
          message: "The selected file is empty.",
        },
      ],
      payload: null,
      unsupportedModules: [],
      availableModules: [],
      totalRecordsInFile: 0,
    };
  }

  if (fileSizeBytes > MAX_BACKUP_FILE_BYTES) {
    return {
      valid: false,
      issues: [
        {
          severity: "error",
          code: "FILE_TOO_LARGE",
          message: "Backup file exceeds the 10 MB safety limit.",
        },
      ],
      payload: null,
      unsupportedModules: [],
      availableModules: [],
      totalRecordsInFile: 0,
    };
  }

  if (hasUnsafeKeyDeep(rawText)) {
    return {
      valid: false,
      issues: [
        {
          severity: "error",
          code: "UNSAFE_KEY",
          message:
            "Backup rejected: unsafe object key (__proto__, constructor, or prototype) detected.",
        },
      ],
      payload: null,
      unsupportedModules: [],
      availableModules: [],
      totalRecordsInFile: 0,
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return {
      valid: false,
      issues: [
        {
          severity: "error",
          code: "INVALID_JSON",
          message: "File is not valid JSON or appears corrupted.",
        },
      ],
      payload: null,
      unsupportedModules: [],
      availableModules: [],
      totalRecordsInFile: 0,
    };
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return {
      valid: false,
      issues: [
        {
          severity: "error",
          code: "INVALID_FORMAT",
          message: "Expected an APARTS backup JSON object.",
        },
      ],
      payload: null,
      unsupportedModules: [],
      availableModules: [],
      totalRecordsInFile: 0,
    };
  }

  const obj = parsed as Record<string, unknown>;
  const requiredFields = [
    "backupId",
    "appVersion",
    "schemaVersion",
    "createdAt",
    "selectedModules",
    "recordCounts",
    "records",
  ];
  for (const field of requiredFields) {
    if (!(field in obj) || obj[field] === null || obj[field] === undefined) {
      issues.push({
        severity: "error",
        code: "MISSING_FIELD",
        message: `Missing required backup field: "${field}".`,
      });
    }
  }

  if (typeof obj.backupId !== "string" || !obj.backupId.startsWith("BKP-")) {
    issues.push({
      severity: "error",
      code: "INVALID_BACKUP_ID",
      message: "Unrecognized backupId format. This may not be an APARTS backup.",
    });
  }

  if (
    typeof obj.schemaVersion !== "string" ||
    !SUPPORTED_SCHEMA_VERSIONS.includes(obj.schemaVersion)
  ) {
    issues.push({
      severity: "error",
      code: "UNSUPPORTED_SCHEMA",
      message: `Unsupported schema version "${String(obj.schemaVersion)}". Supported: ${SUPPORTED_SCHEMA_VERSIONS.join(", ")}.`,
    });
  }

  if (
    typeof obj.createdAt !== "string" ||
    Number.isNaN(Date.parse(obj.createdAt))
  ) {
    issues.push({
      severity: "error",
      code: "INVALID_TIMESTAMP",
      message: "Backup creation timestamp is invalid.",
    });
  }

  if (!Array.isArray(obj.selectedModules)) {
    issues.push({
      severity: "error",
      code: "INVALID_MODULES",
      message: "selectedModules must be an array.",
    });
  }

  if (
    !obj.records ||
    typeof obj.records !== "object" ||
    Array.isArray(obj.records)
  ) {
    issues.push({
      severity: "error",
      code: "INVALID_RECORDS_MAP",
      message: "records must be an object keyed by module ID.",
    });
  }

  if (issues.some((i) => i.severity === "error")) {
    return {
      valid: false,
      issues,
      payload: null,
      unsupportedModules: [],
      availableModules: [],
      totalRecordsInFile: 0,
    };
  }

  const recordsMap = obj.records as Record<string, unknown>;
  const countsMap =
    obj.recordCounts && typeof obj.recordCounts === "object"
      ? (obj.recordCounts as Record<string, unknown>)
      : {};
  const unsupportedModules: string[] = [];
  const availableModules: BackupModuleId[] = [];
  let totalRecordsInFile = 0;

  for (const modName of obj.selectedModules as unknown[]) {
    if (typeof modName !== "string") {
      issues.push({
        severity: "error",
        code: "INVALID_MODULE_ENTRY",
        message: "Module identifier must be a string.",
      });
      continue;
    }
    if (!KNOWN_MODULES.has(modName)) {
      unsupportedModules.push(modName);
      issues.push({
        severity: "warning",
        code: "UNSUPPORTED_MODULE",
        moduleId: modName,
        message: `Unsupported module "${modName}" will be skipped.`,
      });
      continue;
    }

    const modId = modName as BackupModuleId;
    const modRecords = recordsMap[modId];
    if (!Array.isArray(modRecords)) {
      issues.push({
        severity: "error",
        code: "INVALID_MODULE_ARRAY",
        moduleId: modId,
        message: `Records for module "${modId}" must be an array.`,
      });
      continue;
    }

    const declaredCount = countsMap[modId];
    if (typeof declaredCount === "number" && declaredCount !== modRecords.length) {
      issues.push({
        severity: "error",
        code: "COUNT_MISMATCH",
        moduleId: modId,
        message: `Record count mismatch in "${MODULE_LABELS[modId]}" (declared ${declaredCount}, found ${modRecords.length}).`,
      });
    }

    // Check unsafe keys & duplicate IDs inside records
    const seenIds = new Set<string>();
    for (let i = 0; i < modRecords.length; i++) {
      const rec = modRecords[i];
      if (!rec || typeof rec !== "object" || Array.isArray(rec)) {
        issues.push({
          severity: "error",
          code: "INVALID_RECORD_TYPE",
          moduleId: modId,
          message: `Invalid record object in "${MODULE_LABELS[modId]}" at index ${i}.`,
        });
        continue;
      }
      const rObj = rec as Record<string, unknown>;
      for (const k of Object.keys(rObj)) {
        if (UNSAFE_KEYS.has(k)) {
          issues.push({
            severity: "error",
            code: "UNSAFE_KEY",
            moduleId: modId,
            message: `Unsafe key "${k}" detected in "${MODULE_LABELS[modId]}".`,
          });
        }
      }
      const key = getRecordStableKey(modId, rObj, i);
      if (seenIds.has(key)) {
        issues.push({
          severity: "error",
          code: "DUPLICATE_ID",
          moduleId: modId,
          message: `Duplicate record ID "${key}" in "${MODULE_LABELS[modId]}".`,
        });
      }
      seenIds.add(key);
    }

    availableModules.push(modId);
    totalRecordsInFile += modRecords.length;
  }

  // Cross-module reference check (products -> inventory_stock / damaged_stock)
  if (
    availableModules.includes("products_categories") &&
    Array.isArray(recordsMap.products_categories)
  ) {
    const productSkus = new Set(
      (recordsMap.products_categories as Record<string, unknown>[])
        .map((p) => (typeof p.sku === "string" ? p.sku : ""))
        .filter(Boolean),
    );
    for (const childMod of ["inventory_stock", "damaged_stock"] as const) {
      if (availableModules.includes(childMod) && Array.isArray(recordsMap[childMod])) {
        const orphan = (recordsMap[childMod] as Record<string, unknown>[]).find(
          (r) =>
            typeof r.sku === "string" &&
            r.sku.length > 0 &&
            !productSkus.has(r.sku),
        );
        if (orphan) {
          issues.push({
            severity: "warning",
            code: "ORPHAN_REFERENCE",
            moduleId: childMod,
            message: `Reference warning: "${MODULE_LABELS[childMod]}" includes SKU "${String(orphan.sku)}" missing from Products & Categories.`,
          });
        }
      }
    }
  }

  const hasErrors = issues.some((i) => i.severity === "error");
  return {
    valid: !hasErrors,
    issues,
    payload: hasErrors ? null : (obj as unknown as BackupFilePayload),
    unsupportedModules,
    availableModules,
    totalRecordsInFile,
  };
}

export function buildRestorePlan(params: {
  payload: BackupFilePayload;
  selectedModules: readonly BackupModuleId[];
  existingByModule: Partial<Record<BackupModuleId, readonly Record<string, unknown>[]>>;
}): RestorePlanSummary {
  const { payload, selectedModules, existingByModule } = params;
  const selectedSet = new Set(selectedModules);
  const availableInFile = new Set(payload.selectedModules);
  const relationshipWarnings: string[] = [];

  for (const modId of selectedModules) {
    const deps = MODULE_DEPENDENCIES[modId] ?? [];
    for (const dep of deps) {
      if (availableInFile.has(dep) && !selectedSet.has(dep)) {
        relationshipWarnings.push(
          `"${MODULE_LABELS[modId]}" depends on "${MODULE_LABELS[dep]}". Select both to keep product links valid.`,
        );
      }
    }
  }

  let totalBackupRecords = 0;
  let totalNewRecords = 0;
  let totalConflicts = 0;

  const modules: ModuleRestorePlan[] = selectedModules.map((modId) => {
    const backupList = payload.records[modId] ?? [];
    const existingList = existingByModule[modId] ?? [];
    const existingKeys = new Set(
      existingList.map((r, i) => getRecordStableKey(modId, r, i)),
    );

    let newCount = 0;
    let conflictCount = 0;
    backupList.forEach((rec, i) => {
      const k = getRecordStableKey(modId, rec, i);
      if (existingKeys.has(k)) conflictCount += 1;
      else newCount += 1;
    });

    totalBackupRecords += backupList.length;
    totalNewRecords += newCount;
    totalConflicts += conflictCount;

    return {
      moduleId: modId,
      label: MODULE_LABELS[modId],
      existingCount: existingList.length,
      backupCount: backupList.length,
      newCount,
      conflictCount,
      isFinancialOrStock: FINANCIAL_OR_STOCK_MODULES.has(modId),
    };
  });

  return {
    modules,
    totalBackupRecords,
    totalNewRecords,
    totalConflicts,
    relationshipWarnings,
    canProceed: selectedModules.length > 0 && relationshipWarnings.length === 0,
  };
}

/**
 * Executes a safe atomic restore inside ISOLATED DEMO STORAGE only.
 * Never mutates live Dexie DB or existing business repositories.
 */
export function executeSafeRestore(params: {
  payload: BackupFilePayload;
  selectedModules: readonly BackupModuleId[];
  mode: RestoreMode;
  conflictStrategy: RestoreConflictStrategy;
  existingByModule: Partial<Record<BackupModuleId, readonly Record<string, unknown>[]>>;
  persist?: boolean;
}): RestoreExecutionResult {
  const {
    payload,
    selectedModules,
    mode,
    conflictStrategy,
    existingByModule,
    persist = true,
  } = params;

  const completedAt = new Date().toISOString();
  const plan = buildRestorePlan({ payload, selectedModules, existingByModule });

  if (!plan.canProceed) {
    return {
      ok: false,
      message:
        plan.relationshipWarnings[0] ??
        "Restore plan invalid. Select valid modules before confirming.",
      completedAt,
      mode,
      conflictStrategy,
      snapshotId: null,
      restoredCount: 0,
      skippedCount: 0,
      conflictsResolvedCount: 0,
      failedCount: selectedModules.length,
      modulesTouched: [],
    };
  }

  // 1. Capture pre-restore recovery snapshot
  const snapshotId = `SNAP-${Date.now().toString(36).toUpperCase()}`;
  const snapshot: PreRestoreSnapshot = {
    snapshotId,
    createdAt: completedAt,
    store: { ...existingByModule } as Record<string, readonly Record<string, unknown>[]>,
  };

  // 2. Build complete next store atomically in memory before writing
  const nextStore: Record<string, Record<string, unknown>[]> = {};
  for (const [k, v] of Object.entries(existingByModule)) {
    nextStore[k] = v ? [...v] : [];
  }

  let restoredCount = 0;
  let skippedCount = 0;
  let conflictsResolvedCount = 0;

  for (const modId of selectedModules) {
    const incoming = payload.records[modId] ?? [];
    const current = nextStore[modId] ?? [];

    if (mode === "replace") {
      nextStore[modId] = [...incoming];
      restoredCount += incoming.length;
      continue;
    }

    // Merge mode (strict deduplication — never duplicates financial or stock records!)
    const byKey = new Map<string, Record<string, unknown>>();
    current.forEach((rec, i) => {
      byKey.set(getRecordStableKey(modId, rec, i), rec);
    });

    incoming.forEach((rec, i) => {
      const key = getRecordStableKey(modId, rec, i);
      if (!byKey.has(key)) {
        byKey.set(key, rec);
        restoredCount += 1;
      } else if (FINANCIAL_OR_STOCK_MODULES.has(modId)) {
        // Protect financial/stock records from blind overwrite during merge
        if (conflictStrategy === "use_backup") {
          byKey.set(key, rec);
          conflictsResolvedCount += 1;
        } else {
          skippedCount += 1;
        }
      } else if (conflictStrategy === "use_backup") {
        byKey.set(key, rec);
        conflictsResolvedCount += 1;
      } else {
        skippedCount += 1;
      }
    });

    nextStore[modId] = [...byKey.values()];
  }

  // 3. Persist snapshot & restored demo store atomically
  if (persist && typeof window !== "undefined") {
    try {
      window.localStorage.setItem(
        PRE_RESTORE_SNAPSHOT_KEY,
        JSON.stringify(snapshot),
      );
      saveRecoverySnapshot(snapshot, true);
      window.localStorage.setItem(
        RESTORE_DEMO_STORE_KEY,
        JSON.stringify({
          snapshotId,
          restoredAt: completedAt,
          mode,
          conflictStrategy,
          modules: nextStore,
        }),
      );
    } catch {
      return {
        ok: false,
        message:
          "Browser storage write failed. Restore aborted without modifying data.",
        completedAt,
        mode,
        conflictStrategy,
        snapshotId: null,
        restoredCount: 0,
        skippedCount: 0,
        conflictsResolvedCount: 0,
        failedCount: selectedModules.length,
        modulesTouched: [],
      };
    }
  }

  return {
    ok: true,
    message: `Restore completed in isolated demo storage (${mode} mode). Pre-restore snapshot ${snapshotId} saved.`,
    completedAt,
    mode,
    conflictStrategy,
    snapshotId,
    restoredCount,
    skippedCount,
    conflictsResolvedCount,
    failedCount: 0,
    modulesTouched: [...selectedModules],
  };
}
