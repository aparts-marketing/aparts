import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  Upload,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Button, StatusBadge } from "../design-system";
import { runBackupExport } from "./backupExportService";
import {
  deleteRecoverySnapshot,
  loadRecoverySnapshots,
  loadReminderPrefs,
  readBackupStorageEstimate,
  rollbackToRecoverySnapshot,
  saveReminderPrefs,
  type BackupStorageEstimate,
  type RecoveryExecutionResult,
} from "./backupPhase213Service";
import {
  buildBackupSummarySnapshot,
  collectAvailableBackupData,
  loadBackupHistory,
  saveBackupHistoryEntry,
} from "./backupRepository";
import type { PreRestoreSnapshot } from "./backupRestoreTypes";
import type {
  BackupExportProgress,
  BackupHistoryEntry,
  BackupMode,
  BackupModuleId,
  BackupPendingSyncAdapter,
  BackupReminderPreferences,
} from "./backupTypes";
import { BackupModuleSelector } from "./components/BackupModuleSelector";
import {
  BackupHistoryPanel,
  BackupRemindersAndStorage,
  RecoveryCenterPanel,
} from "./components/BackupPhase213Panels";
import { BackupStatusCard } from "./components/BackupStatusCard";
import { RestoreBackupFlow } from "./components/RestoreBackupFlow";

export interface BackupCenterPageProps {
  /** Optional Phase 20 pending sync adapter (never recreates Phase 20). */
  pendingSyncAdapter?: BackupPendingSyncAdapter;
  onBack?: () => void;
}

type BackupTab = "overview" | "history" | "recovery" | "settings";

export function BackupCenterPage({
  pendingSyncAdapter,
  onBack,
}: BackupCenterPageProps) {
  const dataset = useMemo(
    () => collectAvailableBackupData(pendingSyncAdapter),
    [pendingSyncAdapter],
  );
  const [tab, setTab] = useState<BackupTab>("overview");
  const [history, setHistory] = useState<BackupHistoryEntry[]>(() =>
    loadBackupHistory(),
  );
  const [snapshots, setSnapshots] = useState<PreRestoreSnapshot[]>(() =>
    loadRecoverySnapshots(),
  );
  const [reminderPrefs, setReminderPrefs] = useState<BackupReminderPreferences>(
    () => loadReminderPrefs(),
  );
  const [storage, setStorage] = useState<BackupStorageEstimate>({
    indexedDbAvailable: true,
    usageBytes: null,
    quotaBytes: null,
    usagePercent: null,
    localSnapshotsBytes: 0,
    warningLevel: "unknown",
  });
  const [mode, setMode] = useState<BackupMode>("full");
  const [showRestore, setShowRestore] = useState(false);
  const [selectedIds, setSelectedIds] = useState<BackupModuleId[]>(() =>
    dataset.modules.filter((m) => m.available).map((m) => m.id),
  );
  const [progress, setProgress] = useState<BackupExportProgress>({
    phase: "idle",
    percent: 0,
    message: "",
  });

  useEffect(() => {
    void readBackupStorageEstimate(snapshots).then(setStorage);
  }, [snapshots]);

  useEffect(() => {
    saveReminderPrefs(reminderPrefs);
  }, [reminderPrefs]);

  const summary = useMemo(
    () => buildBackupSummarySnapshot(dataset, history),
    [dataset, history],
  );

  const effectiveSelected = useMemo(
    () =>
      mode === "full"
        ? dataset.modules.filter((m) => m.available).map((m) => m.id)
        : selectedIds.filter((id) =>
            dataset.modules.some((m) => m.id === id && m.available),
          ),
    [dataset.modules, mode, selectedIds],
  );

  const isExporting =
    progress.phase === "collecting" ||
    progress.phase === "sanitizing" ||
    progress.phase === "building" ||
    progress.phase === "downloading";

  const handleToggleModule = (id: BackupModuleId) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleCreateBackup = async () => {
    if (isExporting) return;
    const res = await runBackupExport({
      dataset,
      mode,
      selectedModules: effectiveSelected,
      onProgress: setProgress,
    });
    if (res.ok) {
      setHistory(saveBackupHistoryEntry(res.entry));
    }
  };

  const handleRollback = (snapshot: PreRestoreSnapshot): RecoveryExecutionResult => {
    const res = rollbackToRecoverySnapshot(snapshot, true);
    if (res.ok) {
      setHistory(
        saveBackupHistoryEntry({
          backupId: snapshot.snapshotId,
          filename: `Rollback_${snapshot.snapshotId}`,
          createdAt: res.completedAt,
          mode: "full",
          operationType: "recovery",
          selectedModules: Object.keys(snapshot.store) as BackupModuleId[],
          totalRecords: res.restoredRecords,
          sizeBytes: snapshot.sizeBytes ?? 0,
          status: "completed",
          hasLocalSnapshot: false,
          note: res.message,
        }),
      );
    }
    return res;
  };

  if (showRestore) {
    return (
      <RestoreBackupFlow
        existingByModule={dataset.recordsByModule}
        onCancel={() => {
          setShowRestore(false);
          setSnapshots(loadRecoverySnapshots());
          setHistory(loadBackupHistory());
        }}
      />
    );
  }

  return (
    <div
      data-testid="backup-center-page"
      className="mx-auto flex w-full max-w-4xl flex-col gap-3 px-4 py-3 pb-[calc(6rem+env(safe-area-inset-bottom))] md:px-6"
    >
      {/* Compact Header */}
      <header className="flex items-center gap-2">
        {onBack && (
          <button
            type="button"
            aria-label="Back"
            onClick={onBack}
            className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md border border-edge-subtle bg-surface text-fg-primary hover:bg-surface-subtle"
          >
            <ArrowLeft size={20} strokeWidth={2} />
          </button>
        )}
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="truncate text-[20px] font-bold leading-6 text-fg-primary">
              Backup &amp; Restore
            </h1>
            <StatusBadge variant="warning">DEMO</StatusBadge>
          </div>
          <p className="text-[11px] text-fg-secondary">
            Export, validate, restore &amp; recover snapshots
          </p>
        </div>
      </header>

      {/* Compact Tab Navigation (4 tabs fit cleanly at 320px without overflow) */}
      <nav
        role="tablist"
        aria-label="Backup sections"
        className="grid grid-cols-4 gap-1 rounded-xl border border-edge-subtle bg-surface p-1 text-[11px] font-semibold sm:text-[12px]"
      >
        {(
          [
            { id: "overview", label: "Backup" },
            { id: "history", label: "History" },
            { id: "recovery", label: "Recovery" },
            { id: "settings", label: "Settings" },
          ] as const
        ).map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.id)}
              className={[
                "ds-focus-ring min-h-[38px] rounded-lg px-1.5 transition-colors",
                active
                  ? "bg-brand-primary text-fg-on-brand shadow-xs"
                  : "text-fg-secondary hover:bg-surface-subtle hover:text-fg-primary",
              ].join(" ")}
            >
              {item.label}
            </button>
          );
        })}
      </nav>

      {tab === "overview" && (
        <>
          <div
            role="note"
            className="flex items-start gap-2 rounded-xl border border-warning-border bg-warning-soft px-3.5 py-2.5 text-[12px] leading-5 text-warning-text"
          >
            <AlertTriangle size={16} className="mt-0.5 shrink-0" />
            <span>
              <strong>Unencrypted export:</strong> Downloaded backups may contain
              sensitive business data. Passwords, tokens, and session credentials
              are stripped automatically.
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 lg:grid-cols-[1.1fr_0.9fr] lg:items-start">
            <div className="flex flex-col gap-3">
              <BackupStatusCard summary={summary} />
              <BackupModuleSelector
                mode={mode}
                modules={summary.modules}
                selectedIds={effectiveSelected}
                onChangeMode={setMode}
                onToggleModule={handleToggleModule}
              />
            </div>

            <div className="flex flex-col gap-3">
              <section className="flex flex-col gap-2.5 rounded-xl border border-edge-subtle bg-surface p-4">
                <h2 className="text-[14px] font-bold text-fg-primary">
                  Actions
                </h2>
                <Button
                  type="button"
                  variant="primary"
                  leadingIcon={<Download />}
                  disabled={isExporting || effectiveSelected.length === 0}
                  data-testid="create-backup-button"
                  onClick={() => void handleCreateBackup()}
                  className="min-h-touch w-full"
                >
                  {isExporting ? "Creating Backup..." : "Create Backup"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  leadingIcon={<Upload />}
                  data-testid="restore-backup-button"
                  onClick={() => setShowRestore(true)}
                  className="min-h-touch w-full"
                >
                  Restore Backup
                </Button>
                <p className="text-[11px] text-fg-muted">
                  Selected: {effectiveSelected.length} module
                  {effectiveSelected.length === 1 ? "" : "s"}. Restore saves a
                  pre-restore snapshot automatically.
                </p>

                {progress.phase !== "idle" && (
                  <div
                    role="status"
                    className={[
                      "rounded-lg border px-3 py-2.5 text-[12px]",
                      progress.phase === "error"
                        ? "border-error-border bg-error-soft text-error-text"
                        : progress.phase === "success"
                          ? "border-success-border bg-success-soft text-success-text"
                          : "border-info-border bg-info-soft text-info-text",
                    ].join(" ")}
                  >
                    <div className="flex items-center gap-1.5 font-semibold">
                      {progress.phase === "success" && <CheckCircle2 size={14} />}
                      <span>{progress.message}</span>
                    </div>
                    {progress.phase !== "error" && (
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-surface/80">
                        <div
                          className="h-full rounded-full bg-brand-primary transition-all"
                          style={{ width: `${progress.percent}%` }}
                        />
                      </div>
                    )}
                  </div>
                )}
              </section>
            </div>
          </div>
        </>
      )}

      {tab === "history" && <BackupHistoryPanel history={history} />}

      {tab === "recovery" && (
        <RecoveryCenterPanel
          snapshots={snapshots}
          onRollback={handleRollback}
          onDeleteSnapshot={(id) => setSnapshots(deleteRecoverySnapshot(id, true))}
        />
      )}

      {tab === "settings" && (
        <BackupRemindersAndStorage
          prefs={reminderPrefs}
          lastSuccessfulBackupAt={summary.lastBackupAt}
          storage={storage}
          onChangePrefs={setReminderPrefs}
        />
      )}
    </div>
  );
}
