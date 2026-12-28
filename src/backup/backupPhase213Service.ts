import type { PreRestoreSnapshot } from "./backupRestoreTypes.ts";
import type {
  BackupHistoryEntry,
  BackupOperationType,
  BackupReminderFrequency,
  BackupReminderPreferences,
} from "./backupTypes.ts";

/** Dedicated isolated Phase 21.3 storage keys (never touches unrelated app storage). */
const RESTORE_DEMO_STORE_KEY = "aparts.backup.restoredDemo.v1";
export const RECOVERY_SNAPSHOTS_LIST_KEY = "aparts.backup.snapshots.v1";
export const LOCAL_BACKUP_PAYLOADS_KEY = "aparts.backup.localPayloads.v1";
export const BACKUP_REMINDER_PREFS_KEY = "aparts.backup.reminders.v1";

export const DEFAULT_REMINDER_PREFS: BackupReminderPreferences = {
  enabled: true,
  frequency: "weekly",
};

const FREQUENCY_MS: Record<BackupReminderFrequency, number> = {
  daily: 24 * 60 * 60 * 1000,
  weekly: 7 * 24 * 60 * 60 * 1000,
  monthly: 30 * 24 * 60 * 60 * 1000,
};

export interface BackupStorageEstimate {
  readonly indexedDbAvailable: boolean;
  readonly usageBytes: number | null;
  readonly quotaBytes: number | null;
  readonly usagePercent: number | null;
  readonly localSnapshotsBytes: number;
  readonly warningLevel: "ok" | "high" | "critical" | "unknown";
}

export interface BackupReminderStatus {
  readonly lastSuccessfulAt: string | null;
  readonly nextRecommendedAt: string | null;
  readonly isOverdue: boolean;
  readonly statusMessage: string;
}

export interface RecoveryExecutionResult {
  readonly ok: boolean;
  readonly snapshotId: string;
  readonly restoredRecords: number;
  readonly modulesRestored: number;
  readonly completedAt: string;
  readonly message: string;
}

function estimateStringBytes(text: string): number {
  if (typeof TextEncoder !== "undefined") {
    return new TextEncoder().encode(text).length;
  }
  return text.length;
}

export function loadRecoverySnapshots(): PreRestoreSnapshot[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(RECOVERY_SNAPSHOTS_LIST_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as PreRestoreSnapshot[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveRecoverySnapshot(
  snapshot: PreRestoreSnapshot,
  persist = true,
): { ok: true; snapshots: PreRestoreSnapshot[] } | { ok: false; error: string } {
  const jsonSize = estimateStringBytes(JSON.stringify(snapshot.store));
  const recordCount = Object.values(snapshot.store).reduce(
    (sum, arr) => sum + (Array.isArray(arr) ? arr.length : 0),
    0,
  );
  const enriched: PreRestoreSnapshot = {
    ...snapshot,
    sizeBytes: snapshot.sizeBytes ?? jsonSize,
    recordCount: snapshot.recordCount ?? recordCount,
  };
  const existing = loadRecoverySnapshots().filter(
    (s) => s.snapshotId !== enriched.snapshotId,
  );
  const next = [enriched, ...existing].slice(0, 10);

  if (persist && typeof window !== "undefined") {
    try {
      window.localStorage.setItem(
        RECOVERY_SNAPSHOTS_LIST_KEY,
        JSON.stringify(next),
      );
    } catch {
      return {
        ok: false,
        error: "Could not save recovery snapshot due to browser storage limits.",
      };
    }
  }
  return { ok: true, snapshots: next };
}

export function deleteRecoverySnapshot(
  snapshotId: string,
  persist = true,
): PreRestoreSnapshot[] {
  const next = loadRecoverySnapshots().filter(
    (s) => s.snapshotId !== snapshotId,
  );
  if (persist && typeof window !== "undefined") {
    try {
      window.localStorage.setItem(
        RECOVERY_SNAPSHOTS_LIST_KEY,
        JSON.stringify(next),
      );
    } catch {
      // Ignore write error while returning filtered list
    }
  }
  return next;
}

export function getTotalSnapshotsSizeBytes(
  snapshots: readonly PreRestoreSnapshot[],
): number {
  return snapshots.reduce(
    (sum, s) =>
      sum + (s.sizeBytes ?? estimateStringBytes(JSON.stringify(s.store))),
    0,
  );
}

/**
 * Safely rolls back the isolated demo store to a selected pre-restore snapshot.
 * Never deletes unrelated storage or mutates live Dexie repositories.
 */
export function rollbackToRecoverySnapshot(
  snapshot: PreRestoreSnapshot,
  persist = true,
): RecoveryExecutionResult {
  const completedAt = new Date().toISOString();
  const moduleKeys = Object.keys(snapshot.store);
  const restoredRecords = Object.values(snapshot.store).reduce(
    (sum, arr) => sum + (Array.isArray(arr) ? arr.length : 0),
    0,
  );

  if (!snapshot.store || typeof snapshot.store !== "object" || moduleKeys.length === 0) {
    return {
      ok: false,
      snapshotId: snapshot.snapshotId,
      restoredRecords: 0,
      modulesRestored: 0,
      completedAt,
      message: "Snapshot data is empty or corrupted. Rollback aborted.",
    };
  }

  if (persist && typeof window !== "undefined") {
    try {
      window.localStorage.setItem(
        RESTORE_DEMO_STORE_KEY,
        JSON.stringify({
          snapshotId: snapshot.snapshotId,
          restoredAt: completedAt,
          mode: "recovery",
          modules: snapshot.store,
        }),
      );
    } catch {
      return {
        ok: false,
        snapshotId: snapshot.snapshotId,
        restoredRecords: 0,
        modulesRestored: 0,
        completedAt,
        message: "Browser storage write failed. Rollback aborted safely.",
      };
    }
  }

  return {
    ok: true,
    snapshotId: snapshot.snapshotId,
    restoredRecords,
    modulesRestored: moduleKeys.length,
    completedAt,
    message: `Rolled back isolated demo data to snapshot ${snapshot.snapshotId}.`,
  };
}

/* =========================== LOCAL PAYLOAD CACHE =========================== */
export function saveLocalBackupPayload(
  backupId: string,
  jsonString: string,
): boolean {
  if (typeof window === "undefined") return false;
  try {
    const raw = window.localStorage.getItem(LOCAL_BACKUP_PAYLOADS_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    // Keep only the 3 most recent local payloads to avoid exhausting storage
    const keys = Object.keys(map);
    if (keys.length >= 3) {
      delete map[keys[0]!];
    }
    map[backupId] = jsonString;
    window.localStorage.setItem(LOCAL_BACKUP_PAYLOADS_KEY, JSON.stringify(map));
    return true;
  } catch {
    return false;
  }
}

export function getLocalBackupPayload(backupId: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(LOCAL_BACKUP_PAYLOADS_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, string>;
    return typeof map[backupId] === "string" ? map[backupId]! : null;
  } catch {
    return null;
  }
}

export function redownloadLocalBackup(entry: BackupHistoryEntry): boolean {
  const json = getLocalBackupPayload(entry.backupId);
  if (!json || typeof document === "undefined") return false;
  const blob = new Blob([json], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = entry.filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

/* =========================== HISTORY FILTERING =========================== */
export function filterBackupHistory(
  history: readonly BackupHistoryEntry[],
  opFilter: BackupOperationType | "all",
  statusFilter: "all" | "completed" | "failed",
): BackupHistoryEntry[] {
  return history.filter((entry) => {
    const op = entry.operationType ?? "export";
    if (opFilter !== "all" && op !== opFilter) return false;
    if (statusFilter !== "all" && entry.status !== statusFilter) return false;
    return true;
  });
}

/* =========================== REMINDERS =========================== */
export function loadReminderPrefs(): BackupReminderPreferences {
  if (typeof window === "undefined") return DEFAULT_REMINDER_PREFS;
  try {
    const raw = window.localStorage.getItem(BACKUP_REMINDER_PREFS_KEY);
    if (!raw) return DEFAULT_REMINDER_PREFS;
    const parsed = JSON.parse(raw) as Partial<BackupReminderPreferences>;
    if (
      parsed.frequency === "daily" ||
      parsed.frequency === "weekly" ||
      parsed.frequency === "monthly"
    ) {
      return {
        enabled: Boolean(parsed.enabled),
        frequency: parsed.frequency,
      };
    }
  } catch {
    // Fallback
  }
  return DEFAULT_REMINDER_PREFS;
}

export function saveReminderPrefs(prefs: BackupReminderPreferences): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(BACKUP_REMINDER_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage error
  }
}

export function computeReminderStatus(
  prefs: BackupReminderPreferences,
  lastSuccessfulBackupAt: string | null,
  nowMs: number = Date.now(),
): BackupReminderStatus {
  if (!prefs.enabled) {
    return {
      lastSuccessfulAt: lastSuccessfulBackupAt,
      nextRecommendedAt: null,
      isOverdue: false,
      statusMessage: "In-app backup reminders are disabled.",
    };
  }
  if (!lastSuccessfulBackupAt) {
    return {
      lastSuccessfulAt: null,
      nextRecommendedAt: null,
      isOverdue: true,
      statusMessage: "No backup recorded yet. Create your first backup now.",
    };
  }
  const lastMs = Date.parse(lastSuccessfulBackupAt);
  if (!Number.isFinite(lastMs)) {
    return {
      lastSuccessfulAt: null,
      nextRecommendedAt: null,
      isOverdue: true,
      statusMessage: "Last backup date is invalid. Create a fresh backup.",
    };
  }
  const nextMs = lastMs + FREQUENCY_MS[prefs.frequency];
  const isOverdue = nowMs > nextMs;
  return {
    lastSuccessfulAt: lastSuccessfulBackupAt,
    nextRecommendedAt: new Date(nextMs).toISOString(),
    isOverdue,
    statusMessage: isOverdue
      ? `Backup overdue (${prefs.frequency} reminder). Download a fresh backup.`
      : `Up to date (${prefs.frequency} reminder).`,
  };
}

/* =========================== STORAGE ESTIMATE =========================== */
export async function readBackupStorageEstimate(
  snapshots: readonly PreRestoreSnapshot[],
): Promise<BackupStorageEstimate> {
  const localSnapshotsBytes = getTotalSnapshotsSizeBytes(snapshots);
  const indexedDbAvailable =
    typeof window !== "undefined" && typeof window.indexedDB !== "undefined";

  if (
    typeof navigator === "undefined" ||
    !navigator.storage ||
    typeof navigator.storage.estimate !== "function"
  ) {
    return {
      indexedDbAvailable,
      usageBytes: null,
      quotaBytes: null,
      usagePercent: null,
      localSnapshotsBytes,
      warningLevel: "unknown",
    };
  }

  try {
    const est = await navigator.storage.estimate();
    const usageBytes = typeof est.usage === "number" ? est.usage : null;
    const quotaBytes = typeof est.quota === "number" ? est.quota : null;
    const usagePercent =
      usageBytes !== null && quotaBytes !== null && quotaBytes > 0
        ? Math.round((usageBytes / quotaBytes) * 1000) / 10
        : null;
    const warningLevel =
      usagePercent === null
        ? "unknown"
        : usagePercent >= 85
          ? "critical"
          : usagePercent >= 65
            ? "high"
            : "ok";

    return {
      indexedDbAvailable,
      usageBytes,
      quotaBytes,
      usagePercent,
      localSnapshotsBytes,
      warningLevel,
    };
  } catch {
    return {
      indexedDbAvailable,
      usageBytes: null,
      quotaBytes: null,
      usagePercent: null,
      localSnapshotsBytes,
      warningLevel: "unknown",
    };
  }
}
