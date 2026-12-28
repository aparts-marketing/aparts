import {
  DEFAULT_SYNC_PREFERENCES,
  DEMO_SYNC_CONFLICTS,
  SYNC_CONFLICTS_STORAGE_KEY,
  SYNC_PREFERENCES_STORAGE_KEY,
} from "./conflictData.ts";
import type {
  ConflictResolutionAction,
  SyncConflictRecord,
  SyncPreferences,
  SyncSafetyWarning,
} from "./conflictTypes.ts";
import { getQueueCounts } from "./SyncQueueRepository.ts";
import { formatBytesCompact } from "./SyncService.ts";
import type {
  SimulatedNetworkState,
  StorageEstimateInfo,
  SyncStateSnapshot,
  UserRole,
} from "./types.ts";

export function loadSyncConflicts(): SyncConflictRecord[] {
  if (typeof window === "undefined") return [...DEMO_SYNC_CONFLICTS];
  try {
    const raw = window.localStorage.getItem(SYNC_CONFLICTS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as SyncConflictRecord[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // Graceful fallback
  }
  return [...DEMO_SYNC_CONFLICTS];
}

export function saveSyncConflicts(conflicts: readonly SyncConflictRecord[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      SYNC_CONFLICTS_STORAGE_KEY,
      JSON.stringify(conflicts),
    );
  } catch {
    // Ignore storage failures
  }
}

export function loadSyncPreferences(): SyncPreferences {
  if (typeof window === "undefined") return DEFAULT_SYNC_PREFERENCES;
  try {
    const raw = window.localStorage.getItem(SYNC_PREFERENCES_STORAGE_KEY);
    if (raw) {
      return { ...DEFAULT_SYNC_PREFERENCES, ...(JSON.parse(raw) as Partial<SyncPreferences>) };
    }
  } catch {
    // Fallback
  }
  return DEFAULT_SYNC_PREFERENCES;
}

export function saveSyncPreferences(prefs: SyncPreferences): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      SYNC_PREFERENCES_STORAGE_KEY,
      JSON.stringify(prefs),
    );
  } catch {
    // Ignore
  }
}

export function getConflictCounts(conflicts: readonly SyncConflictRecord[]) {
  let unresolved = 0;
  let ownerReview = 0;
  let resolved = 0;
  const affectedRefs = new Set<string>();

  for (const c of conflicts) {
    affectedRefs.add(c.entityRef);
    if (c.status === "resolved") resolved += 1;
    else {
      unresolved += 1;
      if (c.requiresOwnerReview) ownerReview += 1;
    }
  }

  return {
    unresolved,
    ownerReview,
    resolved,
    affectedRecords: affectedRefs.size,
  };
}

/**
 * Resolves a conflict safely.
 * Strict policy:
 * - Financial & stock conflicts require `owner` role.
 * - Items requiring backend reconciliation NEVER fake a `resolved` state —
 *   they move to `pending_owner_review` while preserving original conflicting versions.
 * - Every action appends an immutable entry to `resolutionHistory`.
 */
export function resolveConflictSafely(params: {
  conflicts: readonly SyncConflictRecord[];
  conflictId: string;
  action: ConflictResolutionAction;
  role: UserRole;
  note?: string;
  mergedValues?: Record<string, string>;
  nowIso?: string;
}):
  | { ok: true; conflicts: SyncConflictRecord[]; message: string }
  | { ok: false; error: string } {
  const {
    conflicts,
    conflictId,
    action,
    role,
    note = "",
    mergedValues,
    nowIso = new Date().toISOString(),
  } = params;

  const target = conflicts.find((c) => c.conflictId === conflictId);
  if (!target) {
    return { ok: false, error: "Conflict record not found." };
  }

  if (target.isFinancialOrStock && role !== "owner") {
    return {
      ok: false,
      error: "Owner approval is required to review financial or stock conflicts.",
    };
  }

  if (
    target.isFinancialOrStock &&
    (action === "keep_local" || action === "keep_server" || action === "merge_fields") &&
    target.requiresBackendReconciliation
  ) {
    // Queue safely for backend reconciliation rather than faking a last-write-wins overwrite!
    const next = conflicts.map((c) =>
      c.conflictId === conflictId
        ? {
            ...c,
            status: "pending_owner_review" as const,
            resolutionHistory: [
              ...c.resolutionHistory,
              {
                id: `res-${Date.now().toString(36)}`,
                action: "mark_owner_review" as const,
                resolvedAt: nowIso,
                resolvedByRole: role,
                note:
                  note ||
                  "Flagged for authoritative server reconciliation (no last-write-wins applied).",
              },
            ],
          }
        : c,
    );
    return {
      ok: true,
      conflicts: next,
      message:
        "Queued for owner/server reconciliation. Financial & stock records were NOT overwritten.",
    };
  }

  const nextStatus =
    action === "resolve_later"
      ? ("deferred" as const)
      : action === "mark_owner_review"
        ? ("pending_owner_review" as const)
        : ("resolved" as const);

  const next = conflicts.map((c) =>
    c.conflictId === conflictId
      ? {
          ...c,
          status: nextStatus,
          resolutionHistory: [
            ...c.resolutionHistory,
            {
              id: `res-${Date.now().toString(36)}`,
              action,
              resolvedAt: nowIso,
              resolvedByRole: role,
              note: note || `Action: ${action.replace("_", " ")}`,
              mergedValues,
            },
          ],
        }
      : c,
  );

  return {
    ok: true,
    conflicts: next,
    message:
      nextStatus === "resolved"
        ? "Conflict resolved and preserved in resolution history."
        : nextStatus === "deferred"
          ? "Deferred for later review."
          : "Marked pending owner review.",
  };
}

export function evaluateOfflineSafetyWarnings(params: {
  state: SyncStateSnapshot;
  conflicts: readonly SyncConflictRecord[];
  storage: StorageEstimateInfo;
  nowMs?: number;
}): SyncSafetyWarning[] {
  const { state, conflicts, storage, nowMs = Date.now() } = params;
  const warnings: SyncSafetyWarning[] = [];
  const counts = getQueueCounts(state.operations);

  const unsyncedFinancial = state.operations.filter(
    (o) => o.isProtectedFinancialOrStock && o.status !== "synced",
  ).length;
  if (unsyncedFinancial > 0) {
    warnings.push({
      id: "unsynced-fin",
      severity: "warning",
      message: `${unsyncedFinancial} unsynced financial/stock items exist. Do not clear browser data until synced or backed up.`,
    });
  }

  if (storage.warningLevel === "high" || storage.warningLevel === "critical") {
    warnings.push({
      id: "low-storage",
      severity: storage.warningLevel === "critical" ? "error" : "warning",
      message: `Browser storage usage is ${storage.warningLevel}. Back up locally before freeing space.`,
    });
  }

  if (counts.pendingPhotos > 0) {
    warnings.push({
      id: "pending-photos",
      severity: "warning",
      message: `${counts.pendingPhotos} product photo upload(s) waiting for connection.`,
    });
  }

  const stockConflicts = conflicts.filter(
    (c) => c.category === "stock_quantity" && c.status !== "resolved",
  ).length;
  if (stockConflicts > 0) {
    warnings.push({
      id: "stock-disc",
      severity: "error",
      message: `${stockConflicts} unresolved stock discrepancy conflict(s) require owner review.`,
    });
  }

  if (state.lastSuccessfulSyncAt) {
    const lastMs = Date.parse(state.lastSuccessfulSyncAt);
    if (Number.isFinite(lastMs) && nowMs - lastMs > 24 * 60 * 60 * 1000) {
      warnings.push({
        id: "stale-sync",
        severity: "warning",
        message: "More than 24 hours since last successful sync (DEMO).",
      });
    }
  }

  return warnings;
}

/**
 * Generates privacy-safe diagnostics text.
 * Strictly excludes PII, transaction payloads, passwords, API keys, and tokens.
 */
export function buildSanitizedDiagnosticsText(params: {
  browserOnline: boolean;
  simulatedNetwork: SimulatedNetworkState;
  storage: StorageEstimateInfo;
  state: SyncStateSnapshot;
  conflicts: readonly SyncConflictRecord[];
  appVersion?: string;
}): string {
  const counts = getQueueCounts(params.state.operations);
  const cCounts = getConflictCounts(params.conflicts);
  const lastAttempt = params.state.history[0];

  return [
    "APARTS Marketing — Sync Diagnostics (DEMO)",
    `App Version: ${params.appVersion ?? "0.1-prototype"}`,
    `Browser Connectivity: ${params.browserOnline ? "Online" : "Offline"}`,
    `Simulated Server Status: ${params.simulatedNetwork}`,
    `IndexedDB Available: ${params.storage.indexedDbAvailable ? "Yes" : "No"}`,
    `Estimated Storage Used: ${formatBytesCompact(params.storage.usageBytes)}`,
    `Estimated Storage Quota: ${formatBytesCompact(params.storage.quotaBytes)}`,
    `Persistent Storage: ${params.storage.isPersisted === null ? "Unknown" : params.storage.isPersisted ? "Granted" : "Not granted"}`,
    `Queue: pending=${counts.pending}, failed=${counts.failed}, conflicts=${counts.conflicts}, localOnly=${counts.localOnly}, synced=${counts.synced}`,
    `Conflict Center: unresolved=${cCounts.unresolved}, ownerReview=${cCounts.ownerReview}, resolved=${cCounts.resolved}`,
    `Last Sync Result: ${lastAttempt ? `${lastAttempt.attemptId} (${lastAttempt.result})` : "None"}`,
    "Privacy: No PII, payloads, passwords, API keys, or tokens included.",
  ].join("\n");
}
