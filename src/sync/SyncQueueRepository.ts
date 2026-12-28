import { DEMO_SYNC_HISTORY, DEMO_SYNC_OPERATIONS } from "./sampleData.ts";
import type {
  SyncModule,
  SyncOperation,
  SyncOperationType,
  SyncStateSnapshot,
} from "./types.ts";

/**
 * Isolated storage key for Phase 20.1 DEMO Sync Center.
 * Strictly separate from `aparts-prototype` Dexie database.
 */
export const SYNC_DEMO_STORAGE_KEY = "aparts.sync.demo.v1";

export function createInitialSyncState(): SyncStateSnapshot {
  return {
    version: 1,
    simulatedNetwork: "online",
    lastSuccessfulSyncAt: "2026-12-27T19:02:12+05:30",
    isSyncInProgress: false,
    operations: [...DEMO_SYNC_OPERATIONS],
    history: [...DEMO_SYNC_HISTORY],
    processedOperationIds: {
      "op-demo-1009": "2026-12-28T10:21:00+05:30",
      "op-demo-1012": "2026-12-28T10:36:00+05:30",
    },
    nextSampleSeq: 1013,
  };
}

export function loadSyncState(): SyncStateSnapshot {
  if (typeof window === "undefined") return createInitialSyncState();
  try {
    const raw = window.localStorage.getItem(SYNC_DEMO_STORAGE_KEY);
    if (!raw) return createInitialSyncState();
    const parsed = JSON.parse(raw) as Partial<SyncStateSnapshot>;
    if (
      parsed &&
      parsed.version === 1 &&
      Array.isArray(parsed.operations) &&
      Array.isArray(parsed.history)
    ) {
      // Recover any interrupted `syncing` items safely back to `pending`.
      const recoveredOps = parsed.operations.map((op) =>
        op.status === "syncing"
          ? {
              ...op,
              status: "pending" as const,
              errorDescription: "Previous sync was interrupted. Ready to retry.",
            }
          : op,
      );
      return {
        version: 1,
        simulatedNetwork: parsed.simulatedNetwork ?? "online",
        lastSuccessfulSyncAt: parsed.lastSuccessfulSyncAt ?? null,
        isSyncInProgress: false,
        operations: recoveredOps,
        history: parsed.history,
        processedOperationIds: parsed.processedOperationIds ?? {},
        nextSampleSeq:
          typeof parsed.nextSampleSeq === "number" ? parsed.nextSampleSeq : 1013,
      };
    }
  } catch {
    // Graceful recovery
  }
  return createInitialSyncState();
}

export function saveSyncState(state: SyncStateSnapshot): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SYNC_DEMO_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota failure; never delete user data automatically
  }
}

export function computeBackoffMs(retryCount: number): number {
  const base = 30_000; // 30s
  return Math.min(base * Math.pow(2, Math.max(0, retryCount - 1)), 30 * 60_000);
}

/**
 * Enqueues a new sample offline operation safely (idempotent by operationId).
 */
export function enqueueOperation(
  state: SyncStateSnapshot,
  params: {
    type: SyncOperationType;
    module: SyncModule;
    actionLabel: string;
    entityRef: string;
    staffRef?: string;
    dependsOn?: readonly string[];
    isProtectedFinancialOrStock?: boolean;
    isPhotoUpload?: boolean;
    operationId?: string;
  },
): SyncStateSnapshot {
  const opId = params.operationId ?? `op-demo-${state.nextSampleSeq}`;
  if (state.operations.some((op) => op.operationId === opId)) {
    return state;
  }
  const nextOp: SyncOperation = {
    operationId: opId,
    type: params.type,
    module: params.module,
    actionLabel: params.actionLabel,
    entityRef: params.entityRef,
    createdAt: new Date().toISOString(),
    deviceRef: "This Device (DEMO)",
    staffRef: params.staffRef ?? "Owner",
    status: "pending",
    retryCount: 0,
    lastAttemptAt: null,
    nextRetryAt: null,
    errorDescription: null,
    errorKind: null,
    dependsOn: params.dependsOn ?? [],
    isProtectedFinancialOrStock: params.isProtectedFinancialOrStock ?? true,
    isPhotoUpload: params.isPhotoUpload,
  };
  return {
    ...state,
    operations: [nextOp, ...state.operations],
    nextSampleSeq: state.nextSampleSeq + 1,
  };
}

/**
 * Blocks unrestricted deletion of pending financial or stock operations.
 */
export function removeOperationSafely(
  state: SyncStateSnapshot,
  operationId: string,
): { ok: true; state: SyncStateSnapshot } | { ok: false; error: string } {
  const target = state.operations.find((o) => o.operationId === operationId);
  if (!target) {
    return { ok: false, error: "Operation not found." };
  }
  if (target.isProtectedFinancialOrStock && target.status !== "synced") {
    return {
      ok: false,
      error:
        "Pending financial and stock operations cannot be deleted directly. Resolve or sync them safely.",
    };
  }
  const hasDependents = state.operations.some(
    (o) => o.dependsOn.includes(operationId) && o.status !== "synced",
  );
  if (hasDependents) {
    return {
      ok: false,
      error: "Cannot remove this operation because another pending item depends on it.",
    };
  }
  return {
    ok: true,
    state: {
      ...state,
      operations: state.operations.filter((o) => o.operationId !== operationId),
    },
  };
}

export function getQueueCounts(operations: readonly SyncOperation[]) {
  let pending = 0;
  let failed = 0;
  let conflicts = 0;
  let synced = 0;
  let localOnly = 0;
  let pendingPhotos = 0;

  for (const op of operations) {
    if (op.status === "pending" || op.status === "syncing") pending += 1;
    else if (op.status === "failed") failed += 1;
    else if (op.status === "conflict") conflicts += 1;
    else if (op.status === "synced") synced += 1;
    else if (op.status === "local_only") localOnly += 1;

    if (op.isPhotoUpload && op.status !== "synced") {
      pendingPhotos += 1;
    }
  }
  return { pending, failed, conflicts, synced, localOnly, pendingPhotos };
}
