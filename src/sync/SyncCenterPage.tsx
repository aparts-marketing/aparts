import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  History,
  ListTodo,
  RefreshCw,
  Settings,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Button, StatusBadge } from "../design-system";
import { ConflictResolutionCenter } from "./components/ConflictResolutionCenter";
import { OfflineBanner } from "./components/OfflineBanner";
import { PendingOperationsList } from "./components/PendingOperationsList";
import { StorageUsageCard } from "./components/StorageUsageCard";
import { SyncHistoryView } from "./components/SyncHistoryView";
import {
  MultiDeviceScenariosView,
  SyncDiagnosticsView,
  SyncSettingsView,
} from "./components/SyncSettingsAndDiagnostics";
import { SyncSimulator } from "./components/SyncSimulator";
import { SyncStatusBadge } from "./components/SyncStatusBadge";
import {
  evaluateOfflineSafetyWarnings,
  getConflictCounts,
  loadSyncConflicts,
  loadSyncPreferences,
  saveSyncConflicts,
  saveSyncPreferences,
} from "./conflictLogic";
import type { SyncConflictRecord, SyncPreferences } from "./conflictTypes";
import { OFFLINE_CAPABILITY_MATRIX } from "./sampleData";
import {
  enqueueOperation,
  getQueueCounts,
  loadSyncState,
  removeOperationSafely,
  saveSyncState,
} from "./SyncQueueRepository";
import {
  readBrowserStorageEstimate,
  runSimulatedSyncPass,
} from "./SyncService";
import type {
  OperationQueueStatus,
  StorageEstimateInfo,
  SyncStateSnapshot,
  UserRole,
} from "./types";

export interface SyncCenterPageProps {
  queue?: [
    SyncStateSnapshot,
    React.Dispatch<React.SetStateAction<SyncStateSnapshot>>,
  ];
  role?: UserRole;
  onBack?: () => void;
}

type SyncTab =
  | "overview"
  | "pending"
  | "conflicts"
  | "history"
  | "rules"
  | "multi_device"
  | "settings"
  | "diagnostics";

const TAB_TITLES: Record<SyncTab, string> = {
  overview: "Sync Center",
  pending: "Pending Operations",
  conflicts: "Conflict Resolution",
  history: "Sync History",
  rules: "Offline Rules",
  multi_device: "Multi-Device Scenarios",
  settings: "Sync Settings",
  diagnostics: "Sync Diagnostics",
};

const CAPABILITY_BADGE = {
  offline: { label: "Offline OK", variant: "success" as const },
  online: { label: "Online", variant: "info" as const },
  pending_owner_review: { label: "Owner Review", variant: "warning" as const },
  server_required: { label: "Server Required", variant: "error" as const },
};

export function SyncCenterPage({
  role = "owner",
  onBack,
  queue,
}: SyncCenterPageProps) {
  const standalone = useState<SyncStateSnapshot>(
    () => queue?.[0] ?? loadSyncState(),
  );
  const [state, setState] = queue ?? standalone;
  const [conflicts, setConflicts] = useState<SyncConflictRecord[]>(() =>
    loadSyncConflicts(),
  );
  const [preferences, setPreferences] = useState<SyncPreferences>(() =>
    loadSyncPreferences(),
  );
  const [tab, setTab] = useState<SyncTab>("overview");
  const [pendingStatusPreset, setPendingStatusPreset] = useState<
    OperationQueueStatus | "all"
  >("all");
  const [browserOnline, setBrowserOnline] = useState<boolean>(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true,
  );
  const [storage, setStorage] = useState<StorageEstimateInfo>({
    indexedDbAvailable: true,
    usageBytes: null,
    quotaBytes: null,
    usagePercent: null,
    isPersisted: null,
    estimateSupported: false,
    warningLevel: "unknown",
  });
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [removeError, setRemoveError] = useState<string | null>(null);

  useEffect(() => {
    saveSyncState(state);
  }, [state]);

  useEffect(() => {
    saveSyncConflicts(conflicts);
  }, [conflicts]);

  useEffect(() => {
    saveSyncPreferences(preferences);
  }, [preferences]);

  useEffect(() => {
    const onOnline = () => setBrowserOnline(true);
    const onOffline = () => setBrowserOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    void readBrowserStorageEstimate().then(setStorage);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  const counts = useMemo(
    () => getQueueCounts(state.operations),
    [state.operations],
  );
  const conflictCounts = useMemo(
    () => getConflictCounts(conflicts),
    [conflicts],
  );
  const safetyWarnings = useMemo(
    () =>
      evaluateOfflineSafetyWarnings({
        state,
        conflicts,
        storage,
      }),
    [conflicts, state, storage],
  );

  const handleSync = (retryFailedOnly = false) => {
    if (!browserOnline) {
      setSyncNotice("Reconnect before running demo sync.");
      return;
    }
    const result = runSimulatedSyncPass({ state, retryFailedOnly });
    setState(result.state);
    setSyncNotice(result.blockedReason ?? result.attempt.summary);
  };

  const openPendingWith = (status: OperationQueueStatus | "all") => {
    setPendingStatusPreset(status);
    setRemoveError(null);
    setTab("pending");
  };

  const handleRemoveOp = (operationId: string) => {
    const res = removeOperationSafely(state, operationId);
    if (!res.ok) {
      setRemoveError(res.error);
      return;
    }
    setRemoveError(null);
    setState(res.state);
  };

  const networkBadgeStatus =
    !browserOnline || state.simulatedNetwork === "offline"
      ? "offline"
      : state.simulatedNetwork === "server_unavailable"
        ? "failed"
        : "online";

  return (
    <div
      data-testid="sync-center-page"
      className="mx-auto flex w-full max-w-5xl flex-col gap-3 px-4 py-3 pb-24 md:px-6"
    >
      {/* Compact Header */}
      <header className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          {(tab !== "overview" || onBack) && (
            <button
              type="button"
              aria-label="Back"
              onClick={() =>
                tab !== "overview" ? setTab("overview") : onBack?.()
              }
              className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md border border-edge-subtle bg-surface text-fg-primary"
            >
              <ArrowLeft size={20} strokeWidth={2} />
            </button>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-[19px] font-bold leading-6 text-fg-primary sm:text-[20px]">
                {TAB_TITLES[tab]}
              </h1>
              <StatusBadge variant="warning">DEMO</StatusBadge>
            </div>
            <p className="text-[11px] text-fg-secondary">
              Last sync:{" "}
              {state.lastSuccessfulSyncAt
                ? state.lastSuccessfulSyncAt.slice(0, 16).replace("T", " ")
                : "Never"}
            </p>
          </div>
        </div>
        <SyncStatusBadge status={networkBadgeStatus} />
      </header>

      <OfflineBanner
        browserOnline={browserOnline}
        simulatedNetwork={state.simulatedNetwork}
        pendingCount={counts.pending}
        onSyncNow={tab === "overview" ? () => handleSync(false) : undefined}
      />

      {syncNotice && (
        <p
          role="status"
          className="rounded-lg border border-info-border bg-info-soft px-3 py-2 text-[12px] text-info-text"
        >
          {syncNotice}
        </p>
      )}

      {tab === "overview" && (
        <div className="flex flex-col gap-3">
          {/* Safety Warning Strip */}
          {safetyWarnings.length > 0 && (
            <section
              aria-label="Offline safety warnings"
              className="flex flex-col gap-1.5 rounded-xl border border-warning-border bg-warning-soft px-3.5 py-2.5 text-[12px] text-warning-text"
            >
              {safetyWarnings.slice(0, 2).map((w) => (
                <p key={w.id} className="flex items-start gap-1.5">
                  <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                  <span>{w.message}</span>
                </p>
              ))}
            </section>
          )}

          {/* Compact KPI Panel */}
          <section className="grid grid-cols-3 gap-px overflow-hidden rounded-xl border border-edge-subtle bg-edge-subtle">
            <button
              type="button"
              onClick={() => openPendingWith("pending")}
              className="bg-surface px-3 py-2.5 text-left hover:bg-surface-subtle"
            >
              <p className="text-[10px] font-semibold uppercase text-fg-muted">
                Pending
              </p>
              <p className="ds-numeric mt-0.5 text-[20px] font-bold text-warning-text">
                {counts.pending}
              </p>
            </button>
            <button
              type="button"
              onClick={() => openPendingWith("failed")}
              className="bg-surface px-3 py-2.5 text-left hover:bg-surface-subtle"
            >
              <p className="text-[10px] font-semibold uppercase text-fg-muted">
                Failed
              </p>
              <p className="ds-numeric mt-0.5 text-[20px] font-bold text-error-text">
                {counts.failed}
              </p>
            </button>
            <button
              type="button"
              onClick={() => setTab("conflicts")}
              className="bg-surface px-3 py-2.5 text-left hover:bg-surface-subtle"
            >
              <p className="text-[10px] font-semibold uppercase text-fg-muted">
                Conflicts
              </p>
              <p className="ds-numeric mt-0.5 text-[20px] font-bold text-error-text">
                {conflictCounts.unresolved}
              </p>
            </button>
          </section>

          {/* Primary Actions */}
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant="primary"
              leadingIcon={<RefreshCw />}
              data-testid="sync-now-button"
              onClick={() => handleSync(false)}
              className="min-h-touch w-full"
            >
              Sync Now
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={counts.failed === 0}
              onClick={() => handleSync(true)}
              className="min-h-touch w-full"
            >
              Retry Failed ({counts.failed})
            </Button>
          </div>

          {/* Quick Navigation Grid */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            <button
              type="button"
              onClick={() => openPendingWith("all")}
              className="ds-focus-ring flex min-h-[56px] items-center gap-3 rounded-xl border border-edge-subtle bg-surface px-3.5 text-left hover:bg-surface-subtle"
            >
              <ListTodo size={18} className="shrink-0 text-fg-brand" />
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-bold text-fg-primary">
                  Pending Operations
                </span>
                <span className="block text-[11px] text-fg-secondary">
                  {state.operations.length} queue items
                </span>
              </span>
            </button>

            <button
              type="button"
              data-testid="open-conflicts-tab"
              onClick={() => setTab("conflicts")}
              className="ds-focus-ring flex min-h-[56px] items-center gap-3 rounded-xl border border-edge-subtle bg-surface px-3.5 text-left hover:bg-surface-subtle"
            >
              <AlertTriangle size={18} className="shrink-0 text-warning-text" />
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-bold text-fg-primary">
                  Conflict Resolution
                </span>
                <span className="block text-[11px] text-fg-secondary">
                  {conflictCounts.unresolved} unresolved (
                  {conflictCounts.ownerReview} owner)
                </span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => setTab("history")}
              className="ds-focus-ring flex min-h-[56px] items-center gap-3 rounded-xl border border-edge-subtle bg-surface px-3.5 text-left hover:bg-surface-subtle"
            >
              <History size={18} className="shrink-0 text-fg-brand" />
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-bold text-fg-primary">
                  Sync History
                </span>
                <span className="block text-[11px] text-fg-secondary">
                  {state.history.length} attempts
                </span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => setTab("multi_device")}
              className="ds-focus-ring flex min-h-[56px] items-center gap-3 rounded-xl border border-edge-subtle bg-surface px-3.5 text-left hover:bg-surface-subtle"
            >
              <Smartphone size={18} className="shrink-0 text-fg-brand" />
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-bold text-fg-primary">
                  Multi-Device Scenarios
                </span>
                <span className="block text-[11px] text-fg-secondary">
                  5 simulated race cases
                </span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => setTab("settings")}
              className="ds-focus-ring flex min-h-[56px] items-center gap-3 rounded-xl border border-edge-subtle bg-surface px-3.5 text-left hover:bg-surface-subtle"
            >
              <Settings size={18} className="shrink-0 text-fg-brand" />
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-bold text-fg-primary">
                  Sync Settings
                </span>
                <span className="block text-[11px] text-fg-secondary">
                  Preferences &amp; reminders
                </span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => setTab("diagnostics")}
              className="ds-focus-ring flex min-h-[56px] items-center gap-3 rounded-xl border border-edge-subtle bg-surface px-3.5 text-left hover:bg-surface-subtle"
            >
              <Activity size={18} className="shrink-0 text-fg-brand" />
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-bold text-fg-primary">
                  Diagnostics
                </span>
                <span className="block text-[11px] text-fg-secondary">
                  Copy privacy-safe status
                </span>
              </span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setTab("rules")}
            className="ds-focus-ring flex min-h-touch items-center justify-center gap-1.5 rounded-xl border border-edge-subtle bg-surface px-3 text-[12px] font-semibold text-fg-brand hover:bg-surface-subtle"
          >
            <ShieldCheck size={15} /> View Offline Capability Matrix
          </button>

          <StorageUsageCard
            storage={storage}
            pendingImageUploads={counts.pendingPhotos}
          />

          <SyncSimulator
            networkState={state.simulatedNetwork}
            onChangeNetwork={(simulatedNetwork) => {
              setState((prev) => ({ ...prev, simulatedNetwork }));
              setSyncNotice(
                `Simulated network set to ${simulatedNetwork.replace("_", " ")}.`,
              );
            }}
            onAddSampleOfflineOp={() => {
              setState((prev) =>
                enqueueOperation(prev, {
                  type: "sale_invoice",
                  module: "sales",
                  actionLabel: "Post Cash Bill (Offline DEMO)",
                  entityRef: `INV-TMP-${prev.nextSampleSeq}`,
                  isProtectedFinancialOrStock: true,
                }),
              );
              setSyncNotice(
                "Added sample offline bill to isolated DEMO queue.",
              );
            }}
            onSimulateFailedOp={() => {
              setState((prev) => ({
                ...prev,
                operations: [
                  {
                    operationId: `op-fail-${prev.nextSampleSeq}`,
                    type: "purchase_record",
                    module: "purchases",
                    actionLabel: "Purchase Bill (Simulated Failure)",
                    entityRef: `SUP-TMP-${prev.nextSampleSeq}`,
                    createdAt: new Date().toISOString(),
                    deviceRef: "This Device (DEMO)",
                    staffRef: "Owner",
                    status: "failed",
                    retryCount: 1,
                    lastAttemptAt: new Date().toISOString(),
                    nextRetryAt: null,
                    errorDescription: "Simulated temporary network timeout.",
                    errorKind: "temporary",
                    dependsOn: [],
                    isProtectedFinancialOrStock: true,
                  },
                  ...prev.operations,
                ],
                nextSampleSeq: prev.nextSampleSeq + 1,
              }));
              setSyncNotice("Added simulated failed operation.");
            }}
            onSimulateConflictOp={() => {
              setState((prev) => ({
                ...prev,
                operations: [
                  {
                    operationId: `op-conf-${prev.nextSampleSeq}`,
                    type: "stock_adjustment",
                    module: "inventory",
                    actionLabel: "Stock Adjustment (Simulated Conflict)",
                    entityRef: "AP-1002",
                    createdAt: new Date().toISOString(),
                    deviceRef: "This Device (DEMO)",
                    staffRef: "Owner",
                    status: "conflict",
                    retryCount: 1,
                    lastAttemptAt: new Date().toISOString(),
                    nextRetryAt: null,
                    errorDescription: "Server stock differs from local device.",
                    errorKind: "conflict",
                    dependsOn: [],
                    isProtectedFinancialOrStock: true,
                    conflictDetail:
                      "Never auto-resolved using last-write-wins. Owner must review in Conflict Center.",
                  },
                  ...prev.operations,
                ],
                nextSampleSeq: prev.nextSampleSeq + 1,
              }));
              setSyncNotice("Added simulated stock conflict.");
            }}
          />
        </div>
      )}

      {tab === "pending" && (
        <PendingOperationsList
          operations={state.operations}
          initialStatusFilter={pendingStatusPreset}
          onRemoveOperation={handleRemoveOp}
          removeError={removeError}
        />
      )}

      {tab === "conflicts" && (
        <ConflictResolutionCenter
          conflicts={conflicts}
          role={role}
          onChangeConflicts={(next, msg) => {
            setConflicts(next);
            setSyncNotice(msg);
          }}
        />
      )}

      {tab === "history" && <SyncHistoryView history={state.history} />}

      {tab === "multi_device" && (
        <MultiDeviceScenariosView onOpenConflicts={() => setTab("conflicts")} />
      )}

      {tab === "settings" && (
        <SyncSettingsView preferences={preferences} onChange={setPreferences} />
      )}

      {tab === "diagnostics" && (
        <SyncDiagnosticsView
          browserOnline={browserOnline}
          simulatedNetwork={state.simulatedNetwork}
          storage={storage}
          state={state}
          conflicts={conflicts}
        />
      )}

      {tab === "rules" && (
        <ul className="divide-y divide-edge-subtle overflow-hidden rounded-xl border border-edge-subtle bg-surface">
          {OFFLINE_CAPABILITY_MATRIX.map((rule) => {
            const meta = CAPABILITY_BADGE[rule.level];
            return (
              <li
                key={rule.id}
                className="flex items-start justify-between gap-3 px-4 py-3 text-[13px]"
              >
                <div className="min-w-0">
                  <p className="font-bold text-fg-primary">{rule.operation}</p>
                  <p className="text-[12px] text-fg-secondary">{rule.note}</p>
                </div>
                <StatusBadge variant={meta.variant}>{meta.label}</StatusBadge>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
