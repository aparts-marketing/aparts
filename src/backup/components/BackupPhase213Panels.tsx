import {
  AlertTriangle,
  Bell,
  Download,
  HardDrive,
  History,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import { useState } from "react";
import { createPortal } from "react-dom";
import { Button, StatusBadge } from "../../design-system";
import { formatBackupBytes } from "../backupExportService";
import {
  computeReminderStatus,
  filterBackupHistory,
  redownloadLocalBackup,
  type BackupStorageEstimate,
  type RecoveryExecutionResult,
} from "../backupPhase213Service";
import type { PreRestoreSnapshot } from "../backupRestoreTypes";
import type {
  BackupHistoryEntry,
  BackupOperationType,
  BackupReminderFrequency,
  BackupReminderPreferences,
} from "../backupTypes";

function formatIst(iso: string | null): string {
  if (!iso) return "Never";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }).format(d);
}

/* =========================== 1. BACKUP HISTORY PANEL =========================== */
export function BackupHistoryPanel({
  history,
}: {
  history: readonly BackupHistoryEntry[];
}) {
  const [opFilter, setOpFilter] = useState<BackupOperationType | "all">("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "completed" | "failed">("all");
  const [selected, setSelected] = useState<BackupHistoryEntry | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const filtered = filterBackupHistory(history, opFilter, statusFilter);

  return (
    <div className="flex flex-col gap-3">
      {/* Compact Filters */}
      <div className="grid grid-cols-2 gap-2">
        <select
          aria-label="Filter by operation type"
          value={opFilter}
          onChange={(e) => setOpFilter(e.target.value as BackupOperationType | "all")}
          className="ds-focus-ring min-h-touch rounded-lg border border-edge-default bg-surface px-2.5 text-[12px] font-semibold"
        >
          <option value="all">All Operations</option>
          <option value="export">Export</option>
          <option value="import">Import</option>
          <option value="restore">Restore</option>
          <option value="recovery">Recovery</option>
        </select>
        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as "all" | "completed" | "failed")
          }
          className="ds-focus-ring min-h-touch rounded-lg border border-edge-default bg-surface px-2.5 text-[12px] font-semibold"
        >
          <option value="all">All Status</option>
          <option value="completed">Success</option>
          <option value="failed">Failed</option>
        </select>
      </div>

      {msg && (
        <p role="status" className="rounded-lg border border-info-border bg-info-soft px-3 py-2 text-[12px] text-info-text">
          {msg}
        </p>
      )}

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-edge-subtle bg-surface px-4 py-10 text-center text-[13px] text-fg-muted">
          <History size={22} className="mx-auto mb-2 opacity-60" />
          No matching backup history entries.
        </div>
      ) : (
        <ul className="divide-y divide-edge-subtle overflow-hidden rounded-xl border border-edge-subtle bg-surface">
          {filtered.map((item) => {
            const op = item.operationType ?? "export";
            return (
              <li
                key={`${item.backupId}-${item.createdAt}`}
                className="flex flex-col gap-2 px-3.5 py-3 text-[12px]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusBadge variant="info">{op.toUpperCase()}</StatusBadge>
                      <StatusBadge
                        variant={item.status === "completed" ? "success" : "error"}
                      >
                        {item.status === "completed" ? "Success" : "Failed"}
                      </StatusBadge>
                    </div>
                    <p className="mt-1 truncate font-bold text-fg-primary">
                      {item.filename}
                    </p>
                    <p className="text-[11px] text-fg-secondary">
                      {formatIst(item.createdAt)} · {item.mode} ·{" "}
                      {item.totalRecords} records ·{" "}
                      {formatBackupBytes(item.sizeBytes)}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setSelected(item)}
                    className="ds-focus-ring inline-flex min-h-[38px] items-center rounded-lg border border-edge-default bg-surface px-3 text-[12px] font-semibold text-fg-primary"
                  >
                    View Details
                  </button>
                  {item.hasLocalSnapshot && (
                    <button
                      type="button"
                      onClick={() => {
                        const ok = redownloadLocalBackup(item);
                        setMsg(
                          ok
                            ? `Re-downloaded ${item.filename}.`
                            : "Local snapshot no longer available.",
                        );
                      }}
                      className="ds-focus-ring inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-edge-default bg-surface px-3 text-[12px] font-semibold text-fg-brand"
                    >
                      <Download size={13} /> Download Again
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* Details Modal */}
      {selected &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="presentation"
            onClick={() => setSelected(null)}
            className="fixed inset-0 z-50 flex items-end justify-center bg-[#142338]/45 sm:items-center sm:p-4"
          >
            <div
              role="dialog"
              aria-modal="true"
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-t-2xl border border-edge-subtle bg-surface p-4 shadow-xl sm:rounded-2xl"
            >
              <div className="flex items-center justify-between border-b border-edge-subtle pb-2.5">
                <h3 className="text-[15px] font-bold text-fg-primary">
                  Backup Details
                </h3>
                <button
                  type="button"
                  aria-label="Close details"
                  onClick={() => setSelected(null)}
                  className="ds-focus-ring inline-flex h-touch w-touch items-center justify-center rounded-md text-fg-muted"
                >
                  <X size={20} />
                </button>
              </div>
              <dl className="mt-3 flex flex-col gap-1.5 text-[12px]">
                <div className="flex justify-between gap-2">
                  <dt className="text-fg-muted">ID</dt>
                  <dd className="ds-numeric font-bold">{selected.backupId}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-fg-muted">Operation</dt>
                  <dd className="font-bold capitalize">
                    {selected.operationType ?? "export"}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-fg-muted">Type</dt>
                  <dd className="font-semibold capitalize">{selected.mode}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-fg-muted">Records / Size</dt>
                  <dd className="ds-numeric font-semibold">
                    {selected.totalRecords} · {formatBackupBytes(selected.sizeBytes)}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-fg-muted">Modules</dt>
                  <dd className="text-right font-medium">
                    {selected.selectedModules.length}
                  </dd>
                </div>
              </dl>
              <p className="mt-2 rounded-lg bg-surface-subtle p-2 text-[11px] text-fg-secondary break-words">
                {selected.selectedModules.join(", ")}
              </p>
              <Button
                type="button"
                variant="primary"
                onClick={() => setSelected(null)}
                className="mt-3 min-h-touch w-full"
              >
                Close
              </Button>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}

/* =========================== 2. RECOVERY CENTER PANEL =========================== */
export function RecoveryCenterPanel({
  snapshots,
  onRollback,
  onDeleteSnapshot,
}: {
  snapshots: readonly PreRestoreSnapshot[];
  onRollback: (snapshot: PreRestoreSnapshot) => RecoveryExecutionResult;
  onDeleteSnapshot: (snapshotId: string) => void;
}) {
  const [confirmRollback, setConfirmRollback] =
    useState<PreRestoreSnapshot | null>(null);
  const [confirmDelete, setConfirmDelete] =
    useState<PreRestoreSnapshot | null>(null);
  const [lastResult, setLastResult] = useState<RecoveryExecutionResult | null>(
    null,
  );

  return (
    <div className="flex flex-col gap-3">
      <p className="rounded-xl border border-info-border bg-info-soft px-3.5 py-2.5 text-[12px] text-info-text">
        Recovery snapshots are created automatically before each demo restore.
        Rolling back updates only isolated demo data and never deletes live
        business records.
      </p>

      {lastResult && (
        <div
          role="status"
          className={[
            "rounded-xl border px-3.5 py-2.5 text-[12px]",
            lastResult.ok
              ? "border-success-border bg-success-soft text-success-text"
              : "border-error-border bg-error-soft text-error-text",
          ].join(" ")}
        >
          <strong>{lastResult.ok ? "Recovery Complete:" : "Recovery Failed:"}</strong>{" "}
          {lastResult.message} ({lastResult.restoredRecords} records across{" "}
          {lastResult.modulesRestored} modules)
        </div>
      )}

      {snapshots.length === 0 ? (
        <div className="rounded-xl border border-edge-subtle bg-surface px-4 py-10 text-center text-[13px] text-fg-muted">
          No pre-restore recovery snapshots available yet. Run a Restore Backup
          preview to create one.
        </div>
      ) : (
        <ul className="divide-y divide-edge-subtle overflow-hidden rounded-xl border border-edge-subtle bg-surface">
          {snapshots.map((snap) => {
            const modCount = Object.keys(snap.store).length;
            return (
              <li
                key={snap.snapshotId}
                className="flex flex-col gap-2 px-3.5 py-3 text-[12px]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="ds-numeric font-bold text-fg-primary">
                      {snap.snapshotId}
                    </p>
                    <p className="text-[11px] text-fg-secondary">
                      {formatIst(snap.createdAt)} · {modCount} modules ·{" "}
                      {snap.recordCount ?? 0} records ·{" "}
                      {formatBackupBytes(snap.sizeBytes ?? 0)}
                    </p>
                  </div>
                  <StatusBadge variant="neutral">Snapshot</StatusBadge>
                </div>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="primary"
                    leadingIcon={<RotateCcw />}
                    onClick={() => setConfirmRollback(snap)}
                    className="min-h-[40px] flex-1 px-3 text-[12px]"
                  >
                    Rollback
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    leadingIcon={<Trash2 />}
                    onClick={() => setConfirmDelete(snap)}
                    className="min-h-[40px] px-3 text-[12px]"
                  >
                    Delete
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* Rollback Confirmation */}
      {confirmRollback &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="presentation"
            onClick={() => setConfirmRollback(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#142338]/45 p-4"
          >
            <div
              role="dialog"
              aria-modal="true"
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-2xl border border-edge-subtle bg-surface p-5 shadow-xl"
            >
              <h3 className="text-[16px] font-bold text-fg-primary">
                Rollback to {confirmRollback.snapshotId}?
              </h3>
              <p className="mt-1.5 text-[12px] text-fg-secondary">
                Restores {confirmRollback.recordCount ?? 0} records across{" "}
                {Object.keys(confirmRollback.store).length} modules inside
                isolated demo storage. Unrelated app data is untouched.
              </p>
              <div className="mt-4 flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setConfirmRollback(null)}
                  className="min-h-touch flex-1"
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  onClick={() => {
                    const res = onRollback(confirmRollback);
                    setLastResult(res);
                    setConfirmRollback(null);
                  }}
                  className="min-h-touch flex-1"
                >
                  Confirm Rollback
                </Button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {/* Delete Snapshot Confirmation */}
      {confirmDelete &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="presentation"
            onClick={() => setConfirmDelete(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#142338]/45 p-4"
          >
            <div
              role="dialog"
              aria-modal="true"
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-2xl border border-edge-subtle bg-surface p-5 shadow-xl"
            >
              <h3 className="text-[16px] font-bold text-fg-primary">
                Delete snapshot {confirmDelete.snapshotId}?
              </h3>
              <p className="mt-1.5 text-[12px] text-fg-secondary">
                Frees {formatBackupBytes(confirmDelete.sizeBytes ?? 0)} of local
                snapshot space. Live business records are never affected.
              </p>
              <div className="mt-4 flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setConfirmDelete(null)}
                  className="min-h-touch flex-1"
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  onClick={() => {
                    onDeleteSnapshot(confirmDelete.snapshotId);
                    setConfirmDelete(null);
                  }}
                  className="min-h-touch flex-1"
                >
                  Delete
                </Button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}

/* =========================== 3. REMINDERS & STORAGE =========================== */
export function BackupRemindersAndStorage({
  prefs,
  lastSuccessfulBackupAt,
  storage,
  onChangePrefs,
}: {
  prefs: BackupReminderPreferences;
  lastSuccessfulBackupAt: string | null;
  storage: BackupStorageEstimate;
  onChangePrefs: (next: BackupReminderPreferences) => void;
}) {
  const status = computeReminderStatus(prefs, lastSuccessfulBackupAt);
  const availableBytes =
    storage.quotaBytes !== null && storage.usageBytes !== null
      ? Math.max(0, storage.quotaBytes - storage.usageBytes)
      : null;

  return (
    <div className="flex flex-col gap-3">
      {/* In-app Backup Reminders */}
      <section className="rounded-xl border border-edge-subtle bg-surface p-4 text-[13px]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Bell size={17} className="text-fg-brand" />
            <h2 className="text-[14px] font-bold text-fg-primary">
              In-App Backup Reminders
            </h2>
          </div>
          <input
            type="checkbox"
            aria-label="Enable backup reminders"
            checked={prefs.enabled}
            onChange={(e) =>
              onChangePrefs({ ...prefs, enabled: e.target.checked })
            }
            className="h-5 w-5 accent-[var(--brand-primary)]"
          />
        </div>

        <div className="mt-3 grid grid-cols-3 gap-1.5">
          {(["daily", "weekly", "monthly"] as BackupReminderFrequency[]).map(
            (freq) => {
              const active = prefs.frequency === freq;
              return (
                <button
                  key={freq}
                  type="button"
                  disabled={!prefs.enabled}
                  aria-pressed={active}
                  onClick={() => onChangePrefs({ ...prefs, frequency: freq })}
                  className={[
                    "ds-focus-ring min-h-[40px] rounded-lg border text-[12px] font-semibold capitalize disabled:opacity-50",
                    active
                      ? "border-brand-primary bg-brand-primary-soft text-fg-brand"
                      : "border-edge-default bg-surface text-fg-primary",
                  ].join(" ")}
                >
                  {freq}
                </button>
              );
            },
          )}
        </div>

        <dl className="mt-3 grid grid-cols-1 gap-1.5 text-[12px] sm:grid-cols-2">
          <div className="rounded-lg bg-surface-subtle p-2.5">
            <dt className="text-fg-muted">Last Successful Backup</dt>
            <dd className="font-bold text-fg-primary">
              {formatIst(status.lastSuccessfulAt)}
            </dd>
          </div>
          <div className="rounded-lg bg-surface-subtle p-2.5">
            <dt className="text-fg-muted">Next Recommended</dt>
            <dd className="font-bold text-fg-primary">
              {status.nextRecommendedAt ? formatIst(status.nextRecommendedAt) : "—"}
            </dd>
          </div>
        </dl>

        {status.isOverdue && (
          <p className="mt-2.5 flex items-center gap-1.5 rounded-lg border border-warning-border bg-warning-soft px-3 py-2 text-[12px] font-semibold text-warning-text">
            <AlertTriangle size={14} className="shrink-0" />
            <span>{status.statusMessage}</span>
          </p>
        )}

        <p className="mt-2 text-[11px] text-fg-muted">
          In-app reminders only — no automatic background backups, scheduled
          tasks, or cloud uploads are performed.
        </p>
      </section>

      {/* Browser Storage Management */}
      <section className="rounded-xl border border-edge-subtle bg-surface p-4 text-[13px]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <HardDrive size={17} className="text-fg-brand" />
            <h2 className="text-[14px] font-bold text-fg-primary">
              Storage Management
            </h2>
          </div>
          <StatusBadge
            variant={storage.indexedDbAvailable ? "success" : "error"}
          >
            {storage.indexedDbAvailable ? "IndexedDB OK" : "Unavailable"}
          </StatusBadge>
        </div>

        <dl className="mt-3 grid grid-cols-2 gap-2 text-[12px] sm:grid-cols-3">
          <div className="rounded-lg bg-surface-subtle p-2.5">
            <dt className="text-fg-muted">Browser Used</dt>
            <dd className="ds-numeric font-bold text-fg-primary">
              {storage.usageBytes !== null
                ? formatBackupBytes(storage.usageBytes)
                : "Unavailable"}
            </dd>
          </div>
          <div className="rounded-lg bg-surface-subtle p-2.5">
            <dt className="text-fg-muted">Available Est.</dt>
            <dd className="ds-numeric font-bold text-fg-primary">
              {availableBytes !== null
                ? formatBackupBytes(availableBytes)
                : "Unavailable"}
            </dd>
          </div>
          <div className="col-span-2 rounded-lg bg-surface-subtle p-2.5 sm:col-span-1">
            <dt className="text-fg-muted">Local Snapshots</dt>
            <dd className="ds-numeric font-bold text-fg-brand">
              {formatBackupBytes(storage.localSnapshotsBytes)}
            </dd>
          </div>
        </dl>

        {(storage.warningLevel === "high" ||
          storage.warningLevel === "critical") && (
          <p className="mt-2.5 flex items-center gap-1.5 rounded-lg border border-warning-border bg-warning-soft px-3 py-2 text-[12px] text-warning-text">
            <AlertTriangle size={14} className="shrink-0" />
            <span>
              Storage usage is {storage.warningLevel}. Delete old backup
              snapshots in Recovery Center if needed.
            </span>
          </p>
        )}
      </section>
    </div>
  );
}
