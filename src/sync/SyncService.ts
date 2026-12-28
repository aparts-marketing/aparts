import {
  computeBackoffMs,
  getQueueCounts,
} from "./SyncQueueRepository.ts";
import type {
  StorageEstimateInfo,
  SyncAttemptRecord,
  SyncOperation,
  SyncStateSnapshot,
} from "./types.ts";

/**
 * Dependency-aware topological sort so parent operations (e.g. product_create,
 * purchase_record) always process before dependent children (photo_upload, goods_receipt).
 */
export function orderOperationsByDependencies(
  operations: readonly SyncOperation[],
): SyncOperation[] {
  const byId = new Map(operations.map((o) => [o.operationId, o]));
  const visited = new Set<string>();
  const visiting = new Set<string>();
  const ordered: SyncOperation[] = [];

  const visit = (op: SyncOperation) => {
    if (visited.has(op.operationId) || visiting.has(op.operationId)) return;
    visiting.add(op.operationId);
    for (const depId of op.dependsOn) {
      const dep = byId.get(depId);
      if (dep) visit(dep);
    }
    visiting.delete(op.operationId);
    visited.add(op.operationId);
    ordered.push(op);
  };

  const chronological = operations
    .slice()
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  for (const op of chronological) {
    visit(op);
  }
  return ordered;
}

export interface RunSimulatedSyncResult {
  state: SyncStateSnapshot;
  attempt: SyncAttemptRecord;
  blockedReason?: string;
}

/**
 * Reusable simulated dependency-aware sync processor (NO real cloud calls!).
 * Guarantees:
 * - Concurrency guard (blocks duplicate concurrent runs).
 * - Dependency ordering (skips children when parent is still failed/pending/conflict).
 * - Idempotency via `processedOperationIds`.
 * - Never auto-resolves financial/stock conflicts with last-write-wins.
 * - Never marks an operation `synced` before simulated acknowledgement.
 */
export function runSimulatedSyncPass(params: {
  state: SyncStateSnapshot;
  retryFailedOnly?: boolean;
  nowIso?: string;
  forceFailureIds?: readonly string[];
}): RunSimulatedSyncResult {
  const {
    state,
    retryFailedOnly = false,
    nowIso = new Date().toISOString(),
    forceFailureIds = [],
  } = params;

  const startedMs = Date.now();
  const attemptId = `SYNC-${105 + state.history.length}`;

  if (state.isSyncInProgress) {
    return {
      state,
      attempt: {
        attemptId,
        startedAt: nowIso,
        completedAt: nowIso,
        durationMs: 0,
        succeeded: 0,
        failed: 0,
        pending: getQueueCounts(state.operations).pending,
        conflicts: getQueueCounts(state.operations).conflicts,
        result: "interrupted",
        summary: "Another sync pass is already running.",
      },
      blockedReason: "Sync already in progress.",
    };
  }

  if (
    state.simulatedNetwork === "offline" ||
    state.simulatedNetwork === "server_unavailable"
  ) {
    const counts = getQueueCounts(state.operations);
    const reason =
      state.simulatedNetwork === "offline"
        ? "Offline (simulated): operations remain safely queued on this device."
        : "Server unavailable (simulated): please try again later.";
    const attempt: SyncAttemptRecord = {
      attemptId,
      startedAt: nowIso,
      completedAt: nowIso,
      durationMs: Math.max(120, Date.now() - startedMs),
      succeeded: 0,
      failed: counts.failed,
      pending: counts.pending,
      conflicts: counts.conflicts,
      result: "failed",
      summary: reason,
    };
    return {
      state: {
        ...state,
        history: [attempt, ...state.history],
      },
      attempt,
      blockedReason: reason,
    };
  }

  const ordered = orderOperationsByDependencies(state.operations);
  const nextProcessed = { ...state.processedOperationIds };
  const updatedById = new Map<string, SyncOperation>(
    state.operations.map((o) => [o.operationId, o]),
  );
  const forcedFail = new Set(forceFailureIds);

  let succeeded = 0;
  let failed = 0;
  let conflicts = 0;

  for (const op of ordered) {
    if (op.status === "synced" || op.status === "local_only") continue;
    if (op.status === "conflict") {
      conflicts += 1;
      continue;
    }
    if (retryFailedOnly && op.status !== "failed") continue;

    // Idempotency guard: already acknowledged previously
    if (nextProcessed[op.operationId]) {
      updatedById.set(op.operationId, {
        ...op,
        status: "synced",
        errorDescription: null,
        errorKind: null,
        nextRetryAt: null,
        lastAttemptAt: nowIso,
      });
      continue;
    }

    // Dependency guard: parent MUST be acknowledged before child
    const unmetDep = op.dependsOn.find((depId) => {
      const parent = updatedById.get(depId);
      return parent && parent.status !== "synced";
    });
    if (unmetDep) {
      updatedById.set(op.operationId, {
        ...op,
        status: "pending",
        errorDescription: `Waiting for dependent item (${unmetDep}).`,
        errorKind: "temporary",
      });
      continue;
    }

    // Simulated temporary failure for demonstration
    if (forcedFail.has(op.operationId)) {
      const nextRetryCount = op.retryCount + 1;
      const backoffMs = computeBackoffMs(nextRetryCount);
      updatedById.set(op.operationId, {
        ...op,
        status: "failed",
        retryCount: nextRetryCount,
        lastAttemptAt: nowIso,
        nextRetryAt: new Date(Date.now() + backoffMs).toISOString(),
        errorDescription: `Simulated temporary timeout. Backoff ${Math.round(backoffMs / 1000)}s.`,
        errorKind: "temporary",
      });
      failed += 1;
      continue;
    }

    // Permanent validation failure cannot auto-retry without review
    if (op.errorKind === "permanent_validation" && op.status === "failed") {
      failed += 1;
      continue;
    }

    // Acknowledged by simulated server
    nextProcessed[op.operationId] = nowIso;
    updatedById.set(op.operationId, {
      ...op,
      status: "synced",
      lastAttemptAt: nowIso,
      nextRetryAt: null,
      errorDescription: null,
      errorKind: null,
    });
    succeeded += 1;
  }

  const nextOps = state.operations.map(
    (o) => updatedById.get(o.operationId) ?? o,
  );
  const postCounts = getQueueCounts(nextOps);
  const result: SyncAttemptRecord["result"] =
    postCounts.failed === 0 && postCounts.conflicts === 0 && postCounts.pending === 0
      ? "success"
      : succeeded > 0 || postCounts.conflicts > 0
        ? "partial"
        : "failed";

  const attempt: SyncAttemptRecord = {
    attemptId,
    startedAt: nowIso,
    completedAt: new Date().toISOString(),
    durationMs: state.simulatedNetwork === "slow" ? 2800 : 850,
    succeeded,
    failed: postCounts.failed,
    pending: postCounts.pending,
    conflicts: postCounts.conflicts,
    result,
    summary: `DEMO sync: ${succeeded} acknowledged, ${postCounts.failed} failed, ${postCounts.conflicts} conflict(s), ${postCounts.pending} pending.`,
  };

  return {
    state: {
      ...state,
      lastSuccessfulSyncAt: succeeded > 0 ? nowIso : state.lastSuccessfulSyncAt,
      isSyncInProgress: false,
      operations: nextOps,
      history: [attempt, ...state.history],
      processedOperationIds: nextProcessed,
    },
    attempt,
  };
}

/** Reads real browser storage metrics using navigator.storage.estimate(). */
export async function readBrowserStorageEstimate(): Promise<StorageEstimateInfo> {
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
      isPersisted: null,
      estimateSupported: false,
      warningLevel: "unknown",
    };
  }

  try {
    const est = await navigator.storage.estimate();
    const usage = typeof est.usage === "number" ? est.usage : null;
    const quota = typeof est.quota === "number" ? est.quota : null;
    const pct =
      usage !== null && quota !== null && quota > 0
        ? Math.round((usage / quota) * 1000) / 10
        : null;
    const isPersisted =
      typeof navigator.storage.persisted === "function"
        ? await navigator.storage.persisted()
        : null;
    const warningLevel =
      pct === null
        ? "unknown"
        : pct >= 85
          ? "critical"
          : pct >= 65
            ? "high"
            : "ok";

    return {
      indexedDbAvailable,
      usageBytes: usage,
      quotaBytes: quota,
      usagePercent: pct,
      isPersisted,
      estimateSupported: true,
      warningLevel,
    };
  } catch {
    return {
      indexedDbAvailable,
      usageBytes: null,
      quotaBytes: null,
      usagePercent: null,
      isPersisted: null,
      estimateSupported: false,
      warningLevel: "unknown",
    };
  }
}

export function formatBytesCompact(bytes: number | null): string {
  if (bytes === null || !Number.isFinite(bytes)) return "Unavailable";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}
