import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  History,
  PackageX,
  Plus,
  Scale,
  SearchX,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Button, SearchInput, StatusBadge } from "../design-system/components";
import { ProductThumbnail } from "../home/ProductThumbnail";
import { AdjustmentDetailSheet } from "./AdjustmentDetailSheet";
import { DamageDetailSheet } from "./DamageDetailSheet";
import { DamagedStockModal } from "./DamagedStockModal";
import { StockAdjustmentModal } from "./StockAdjustmentModal";
import { StockMovementHistoryView } from "./StockMovementHistoryView";
import { StockReconciliationView } from "./StockReconciliationView";
import {
  applyReconciliationAtomic,
  applyStockAdjustmentAtomic,
  canPerformStockAdjustment,
  canRecordDamage,
  filterAdjustments,
  filterDamages,
  formatTimestampIST,
  formatTrackedStockShort,
  recordDamagedStockAtomic,
  resolveDamagedStockAtomic,
} from "./stockRules";
import {
  loadStockManagementState,
  resetStockManagementState,
  saveStockManagementState,
} from "./storage";
import {
  ADJUSTMENT_TYPE_LABELS,
  DAMAGED_STATUS_LABELS,
  type AdjustmentType,
  type ApplyReconciliationInput,
  type DamagedStockRecord,
  type DamagedStockStatus,
  type RecordDamageInput,
  type ResolveDamageInput,
  type StockAdjustmentInput,
  type StockAdjustmentRecord,
  type StockManagementCallbacks,
  type StockManagementInitialAction,
  type StockManagementState,
  type StockManagementTab,
  type StockPermissionRole,
} from "./types";

export interface StockManagementAppProps {
  initialTab?: StockManagementTab;
  initialSku?: string | null;
  initialAction?: StockManagementInitialAction;
  role?: StockPermissionRole;
  actorName?: string;
  callbacks?: StockManagementCallbacks;
  /** Optional external reset trigger from preview shell. */
  resetSignal?: number;
}

export function StockManagementApp({
  initialTab = "adjustments",
  initialSku = null,
  initialAction = "none",
  role = "owner",
  actorName = role === "owner"
    ? "Shop Owner"
    : role === "employee"
      ? "Shop Staff"
      : "Viewer",
  callbacks,
  resetSignal = 0,
}: StockManagementAppProps) {
  const [activeTab, setActiveTab] = useState<StockManagementTab>(() =>
    initialAction === "view_movements"
      ? "movements"
      : initialAction === "record_damage"
        ? "damaged"
        : initialAction === "new_adjustment"
          ? "adjustments"
          : initialTab,
  );
  const [state, setState] = useState<StockManagementState>(() =>
    loadStockManagementState(),
  );
  const [storageError, setStorageError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Adjustment filters & modals
  const [adjQuery, setAdjQuery] = useState("");
  const [adjType, setAdjType] = useState<AdjustmentType | "all">("all");
  const [adjDateFrom, setAdjDateFrom] = useState("");
  const [adjDateTo, setAdjDateTo] = useState("");
  const [adjModalOpen, setAdjModalOpen] = useState(
    initialAction === "new_adjustment",
  );
  const [selectedAdj, setSelectedAdj] = useState<StockAdjustmentRecord | null>(
    null,
  );

  // Damaged filters & modals
  const [dmgQuery, setDmgQuery] = useState("");
  const [dmgStatus, setDmgStatus] = useState<DamagedStockStatus | "all">("all");
  const [dmgModalOpen, setDmgModalOpen] = useState(
    initialAction === "record_damage",
  );
  const [selectedDmgId, setSelectedDmgId] = useState<string | null>(null);

  useEffect(() => {
    if (resetSignal > 0) {
      setState(resetStockManagementState());
      setStorageError(null);
      setToast("Sample data reset.");
    }
  }, [resetSignal]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(t);
  }, [toast]);

  const commitState = useCallback((next: StockManagementState) => {
    const saved = saveStockManagementState(next);
    if (!saved.ok) {
      setStorageError(saved.error ?? "Unable to save changes locally.");
      return false;
    }
    setStorageError(null);
    setState(next);
    return true;
  }, []);

  const handleCreateAdjustment = useCallback(
    (input: StockAdjustmentInput) => {
      const res = applyStockAdjustmentAtomic(state, input);
      if (!res.ok) return { ok: false, error: res.error };
      if (!res.duplicate && !commitState(res.state)) {
        return { ok: false, error: "Unable to persist adjustment locally." };
      }
      const updatedProd = res.state.products.find(
        (p) => p.sku === res.record.sku,
      );
      if (updatedProd && !res.duplicate) {
        callbacks?.onStockAdjusted?.(res.record, updatedProd);
        const latestMov = res.state.movements[0];
        if (latestMov && latestMov.operationId === res.record.operationId) {
          callbacks?.onMovementRecorded?.(latestMov);
        }
      }
      setToast(`Saved ${res.record.reference}.`);
      return { ok: true };
    },
    [callbacks, commitState, state],
  );

  const handleRecordDamage = useCallback(
    (input: RecordDamageInput) => {
      const res = recordDamagedStockAtomic(state, input);
      if (!res.ok) return { ok: false, error: res.error };
      if (!res.duplicate && !commitState(res.state)) {
        return { ok: false, error: "Unable to persist damage record locally." };
      }
      const updatedProd = res.state.products.find(
        (p) => p.sku === res.record.sku,
      );
      if (updatedProd && !res.duplicate) {
        callbacks?.onDamageRecorded?.(res.record, updatedProd);
        const latestMov = res.state.movements[0];
        if (latestMov && latestMov.operationId === res.record.operationId) {
          callbacks?.onMovementRecorded?.(latestMov);
        }
      }
      setToast(`Recorded ${res.record.reference}.`);
      return { ok: true };
    },
    [callbacks, commitState, state],
  );

  const handleResolveDamage = useCallback(
    (input: ResolveDamageInput) => {
      const res = resolveDamagedStockAtomic(state, input);
      if (!res.ok) return { ok: false, error: res.error };
      if (!commitState(res.state)) {
        return { ok: false, error: "Unable to persist resolution locally." };
      }
      const updatedProd = res.state.products.find(
        (p) => p.sku === res.record.record.sku,
      );
      if (updatedProd) {
        callbacks?.onDamageResolved?.(
          res.record.record,
          res.record.entry,
          updatedProd,
        );
        const latestMov = res.state.movements[0];
        if (latestMov && latestMov.operationId === res.record.entry.operationId) {
          callbacks?.onMovementRecorded?.(latestMov);
        }
      }
      setToast(`Updated ${res.record.record.reference}.`);
      return { ok: true };
    },
    [callbacks, commitState, state],
  );

  const handleApplyReconciliation = useCallback(
    (input: ApplyReconciliationInput) => {
      const res = applyReconciliationAtomic(state, input);
      if (!res.ok) return { ok: false, error: res.error };
      if (!commitState(res.state)) {
        return { ok: false, error: "Unable to persist reconciliation locally." };
      }
      callbacks?.onReconciliationApplied?.(
        res.record.adjustments,
        res.record.movements,
      );
      setToast(
        `Reconciled ${res.record.adjustments.length} item${res.record.adjustments.length === 1 ? "" : "s"}.`,
      );
      return { ok: true };
    },
    [callbacks, commitState, state],
  );

  const filteredAdjustments = useMemo(
    () =>
      filterAdjustments(state.adjustments, {
        query: adjQuery,
        type: adjType,
        dateFrom: adjDateFrom || undefined,
        dateTo: adjDateTo || undefined,
      }),
    [adjDateFrom, adjDateTo, adjQuery, adjType, state.adjustments],
  );

  const filteredDamages = useMemo(
    () => filterDamages(state.damages, { query: dmgQuery, status: dmgStatus }),
    [dmgQuery, dmgStatus, state.damages],
  );

  const selectedDmg = useMemo<DamagedStockRecord | null>(
    () => state.damages.find((d) => d.id === selectedDmgId) ?? null,
    [selectedDmgId, state.damages],
  );

  const adjStats = useMemo(() => {
    const added = state.adjustments.filter(
      (a) => a.quantityDelta !== null && a.quantityDelta > 0,
    ).length;
    const removed = state.adjustments.filter(
      (a) => a.quantityDelta !== null && a.quantityDelta < 0,
    ).length;
    const negative = state.products.filter(
      (p) =>
        p.stock.mode === "counted" && p.stock.qty !== null && p.stock.qty < 0,
    ).length;
    return { total: state.adjustments.length, added, removed, negative };
  }, [state.adjustments, state.products]);

  const dmgStats = useMemo(() => {
    let quarantined = 0;
    let repaired = 0;
    let scrapped = 0;
    let returned = 0;
    for (const d of state.damages) {
      quarantined += d.remainingDamagedQty;
      repaired += d.repairedQty;
      scrapped += d.scrappedQty;
      returned += d.returnedQty;
    }
    return { quarantined, repaired, scrapped, returned };
  }, [state.damages]);

  const allowAdj = canPerformStockAdjustment(role);
  const allowDmg = canRecordDamage(role);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 pb-8">
      {/* Storage Error */}
      {storageError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-error-border bg-error-soft px-3.5 py-2.5 text-[13px] font-medium text-error-text"
        >
          <AlertCircle size={16} className="mt-0.5 shrink-0" />
          <span>{storageError}</span>
        </div>
      )}

      {/* Module Tabs */}
      <div
        role="tablist"
        aria-label="Stock management sections"
        className="flex overflow-x-auto border-b border-edge-subtle [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "adjustments"}
          onClick={() => setActiveTab("adjustments")}
          className={[
            "ds-focus-ring inline-flex min-h-[48px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap border-b-2 px-3 text-[13px] font-semibold sm:px-4 sm:text-[14px]",
            activeTab === "adjustments"
              ? "border-brand-primary text-fg-brand"
              : "border-transparent text-fg-secondary hover:text-fg-primary",
          ].join(" ")}
        >
          <ClipboardCheck size={16} aria-hidden="true" />
          <span>Adjustments</span>
          <span className="ds-numeric rounded-full bg-bg-subtle px-1.5 py-0.5 text-[11px] text-fg-muted">
            {state.adjustments.length}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "damaged"}
          onClick={() => setActiveTab("damaged")}
          className={[
            "ds-focus-ring inline-flex min-h-[48px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap border-b-2 px-3 text-[13px] font-semibold sm:px-4 sm:text-[14px]",
            activeTab === "damaged"
              ? "border-brand-primary text-fg-brand"
              : "border-transparent text-fg-secondary hover:text-fg-primary",
          ].join(" ")}
        >
          <PackageX size={16} aria-hidden="true" />
          <span>Damaged</span>
          <span className="ds-numeric rounded-full bg-warning-soft px-1.5 py-0.5 text-[11px] text-warning-text">
            {dmgStats.quarantined}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "movements"}
          onClick={() => setActiveTab("movements")}
          className={[
            "ds-focus-ring inline-flex min-h-[48px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap border-b-2 px-3 text-[13px] font-semibold sm:px-4 sm:text-[14px]",
            activeTab === "movements"
              ? "border-brand-primary text-fg-brand"
              : "border-transparent text-fg-secondary hover:text-fg-primary",
          ].join(" ")}
        >
          <History size={16} aria-hidden="true" />
          <span>Movements</span>
          <span className="ds-numeric rounded-full bg-bg-subtle px-1.5 py-0.5 text-[11px] text-fg-muted">
            {state.movements.length}
          </span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "reconciliation"}
          onClick={() => setActiveTab("reconciliation")}
          className={[
            "ds-focus-ring inline-flex min-h-[48px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap border-b-2 px-3 text-[13px] font-semibold sm:px-4 sm:text-[14px]",
            activeTab === "reconciliation"
              ? "border-brand-primary text-fg-brand"
              : "border-transparent text-fg-secondary hover:text-fg-primary",
          ].join(" ")}
        >
          <Scale size={16} aria-hidden="true" />
          <span>Reconcile</span>
          {adjStats.negative > 0 && (
            <span className="ds-numeric rounded-full bg-error-soft px-1.5 py-0.5 text-[11px] text-error-text">
              {adjStats.negative}
            </span>
          )}
        </button>
      </div>

      {activeTab === "adjustments" ? (
        <section className="flex flex-col gap-4">
          {/* Header + CTA */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[18px] font-bold text-fg-primary">
                Stock Adjustments
              </h2>
              <p className="text-[12px] text-fg-muted">
                Manual counts, additions, removals &amp; status updates
              </p>
            </div>
            {allowAdj ? (
              <Button
                variant="primary"
                leadingIcon={<Plus />}
                onClick={() => setAdjModalOpen(true)}
              >
                New Adjustment
              </Button>
            ) : (
              <span className="rounded-full bg-bg-subtle px-3 py-1.5 text-[12px] font-medium text-fg-muted">
                Read-only role
              </span>
            )}
          </div>

          {/* Summary Cards */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {[
              { label: "Records", value: adjStats.total, tone: "text-fg-primary" },
              { label: "Added", value: adjStats.added, tone: "text-success-text" },
              { label: "Removed", value: adjStats.removed, tone: "text-warning-text" },
              { label: "Negative Review", value: adjStats.negative, tone: adjStats.negative > 0 ? "text-error-text" : "text-fg-muted" },
            ].map((card) => (
              <div
                key={card.label}
                className="rounded-lg border border-edge-subtle bg-surface p-3 shadow-xs"
              >
                <p className="text-[12px] text-fg-muted">{card.label}</p>
                <p className={`ds-numeric mt-0.5 text-[22px] font-bold ${card.tone}`}>
                  {card.value}
                </p>
              </div>
            ))}
          </div>

          {/* Filters */}
          <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
            <div className="w-full lg:max-w-xs">
              <SearchInput
                value={adjQuery}
                onChange={setAdjQuery}
                placeholder="Search SKU, product, ref or reason"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter by adjustment type"
                value={adjType}
                onChange={(e) =>
                  setAdjType(e.target.value as AdjustmentType | "all")
                }
                className="ds-focus-ring min-h-touch rounded-md border border-edge-default bg-surface px-3 text-[13px] font-semibold text-fg-primary"
              >
                <option value="all">All Types</option>
                <option value="add">Add Stock</option>
                <option value="remove">Remove Stock</option>
                <option value="set_count">Set Physical Count</option>
                <option value="set_manual">Manual Status</option>
              </select>
              <input
                type="date"
                aria-label="From date"
                value={adjDateFrom}
                onChange={(e) => setAdjDateFrom(e.target.value)}
                className="ds-focus-ring min-h-touch rounded-md border border-edge-default bg-surface px-2.5 text-[13px] text-fg-primary"
              />
              <input
                type="date"
                aria-label="To date"
                value={adjDateTo}
                onChange={(e) => setAdjDateTo(e.target.value)}
                className="ds-focus-ring min-h-touch rounded-md border border-edge-default bg-surface px-2.5 text-[13px] text-fg-primary"
              />
            </div>
          </div>

          {/* List / Table */}
          {filteredAdjustments.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-lg border border-edge-subtle bg-surface px-5 py-10 text-center">
              <SearchX size={24} className="text-fg-muted" />
              <p className="text-[15px] font-semibold text-fg-primary">
                No adjustments found
              </p>
              <p className="text-[13px] text-fg-muted">
                Try clearing filters or record a new stock adjustment.
              </p>
            </div>
          ) : (
            <>
              <ul className="flex flex-col gap-2 md:hidden">
                {filteredAdjustments.map((rec) => (
                  <li key={rec.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedAdj(rec)}
                      className="ds-focus-ring flex w-full items-start gap-3 rounded-lg border border-edge-subtle bg-surface p-3 text-left shadow-xs active:bg-surface-subtle"
                    >
                      <ProductThumbnail photo={rec.photo} size={48} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="truncate text-[14px] font-semibold text-fg-primary">
                            {rec.productName}
                          </p>
                          <span className="ds-numeric shrink-0 text-[12px] font-bold text-brand-primary">
                            {rec.quantityDelta === null
                              ? "Status"
                              : rec.quantityDelta > 0
                                ? `+${rec.quantityDelta}`
                                : rec.quantityDelta}
                          </span>
                        </div>
                        <p className="ds-numeric text-[12px] text-fg-muted">
                          {rec.reference} · {rec.sku} ·{" "}
                          {ADJUSTMENT_TYPE_LABELS[rec.type]}
                        </p>
                        <p className="mt-1 text-[12px] text-fg-secondary">
                          {formatTrackedStockShort(rec.beforeStock, rec.unit)} →{" "}
                          <strong>
                            {formatTrackedStockShort(rec.afterStock, rec.unit)}
                          </strong>{" "}
                          · {rec.reason}
                        </p>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>

              <div className="hidden overflow-x-auto rounded-lg border border-edge-subtle bg-surface shadow-xs md:block">
                <table className="w-full table-fixed border-collapse text-left">
                  <thead>
                    <tr className="border-b border-edge-subtle bg-surface-subtle text-[12px] font-semibold uppercase tracking-[0.04em] text-fg-secondary">
                      <th className="w-[100px] px-4 py-3">Ref</th>
                      <th className="px-4 py-3">Product</th>
                      <th className="w-[140px] px-3 py-3">Type</th>
                      <th className="w-[160px] px-3 py-3">Before → After</th>
                      <th className="w-[150px] px-3 py-3">Reason</th>
                      <th className="w-[150px] px-4 py-3">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-edge-subtle text-[13px]">
                    {filteredAdjustments.map((rec) => (
                      <tr
                        key={rec.id}
                        onClick={() => setSelectedAdj(rec)}
                        className="cursor-pointer hover:bg-surface-subtle/70"
                      >
                        <td className="ds-numeric px-4 py-3 font-semibold text-fg-primary">
                          {rec.reference}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex min-w-0 items-center gap-2.5">
                            <ProductThumbnail photo={rec.photo} size={48} />
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-fg-primary">
                                {rec.productName}
                              </p>
                              <p className="ds-numeric text-[12px] text-fg-muted">
                                {rec.sku}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3 text-fg-secondary">
                          {ADJUSTMENT_TYPE_LABELS[rec.type]}
                        </td>
                        <td className="ds-numeric px-3 py-3 text-fg-primary">
                          {formatTrackedStockShort(rec.beforeStock, rec.unit)} →{" "}
                          <strong
                            className={
                              rec.isNegativeResult ? "text-error-text" : ""
                            }
                          >
                            {formatTrackedStockShort(rec.afterStock, rec.unit)}
                          </strong>
                        </td>
                        <td className="truncate px-3 py-3 text-fg-secondary">
                          {rec.reason}
                        </td>
                        <td className="px-4 py-3 text-[12px] text-fg-muted">
                          {formatTimestampIST(rec.timestamp)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      ) : activeTab === "damaged" ? (
        <section className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-[18px] font-bold text-fg-primary">
                Damaged Stock
              </h2>
              <p className="text-[12px] text-fg-muted">
                Quarantined separately from sellable inventory
              </p>
            </div>
            {allowDmg ? (
              <Button
                variant="primary"
                leadingIcon={<Plus />}
                onClick={() => setDmgModalOpen(true)}
              >
                Record Damage
              </Button>
            ) : (
              <span className="rounded-full bg-bg-subtle px-3 py-1.5 text-[12px] font-medium text-fg-muted">
                Read-only role
              </span>
            )}
          </div>

          {/* Summary Cards */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {[
              { label: "Quarantined", value: dmgStats.quarantined, tone: "text-warning-text" },
              { label: "Repaired", value: dmgStats.repaired, tone: "text-success-text" },
              { label: "Scrapped", value: dmgStats.scrapped, tone: "text-fg-primary" },
              { label: "Returned", value: dmgStats.returned, tone: "text-info-text" },
            ].map((card) => (
              <div
                key={card.label}
                className="rounded-lg border border-edge-subtle bg-surface p-3 shadow-xs"
              >
                <p className="text-[12px] text-fg-muted">{card.label}</p>
                <p className={`ds-numeric mt-0.5 text-[22px] font-bold ${card.tone}`}>
                  {card.value}
                </p>
              </div>
            ))}
          </div>

          {/* Filters */}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="w-full sm:max-w-xs">
              <SearchInput
                value={dmgQuery}
                onChange={setDmgQuery}
                placeholder="Search damaged stock"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: "all", label: "All" },
                  { id: "quarantined", label: "Quarantined" },
                  { id: "partially_resolved", label: "Partial" },
                  { id: "resolved", label: "Resolved" },
                ] as const
              ).map((f) => {
                const active = dmgStatus === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setDmgStatus(f.id)}
                    className={[
                      "ds-focus-ring min-h-touch rounded-full border px-3 text-[12px] font-semibold",
                      active
                        ? "border-brand-primary bg-brand-primary text-fg-inverse"
                        : "border-edge-default bg-surface text-fg-secondary hover:bg-surface-subtle",
                    ].join(" ")}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* List / Table */}
          {filteredDamages.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-lg border border-edge-subtle bg-surface px-5 py-10 text-center">
              <SearchX size={24} className="text-fg-muted" />
              <p className="text-[15px] font-semibold text-fg-primary">
                No damage records found
              </p>
              <p className="text-[13px] text-fg-muted">
                Record damaged units to track quarantine and resolutions.
              </p>
            </div>
          ) : (
            <>
              <ul className="flex flex-col gap-2 md:hidden">
                {filteredDamages.map((d) => {
                  const variant =
                    d.status === "resolved"
                      ? "success"
                      : d.status === "partially_resolved"
                        ? "warning"
                        : "error";
                  return (
                    <li key={d.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedDmgId(d.id)}
                        className="ds-focus-ring flex w-full items-start gap-3 rounded-lg border border-edge-subtle bg-surface p-3 text-left shadow-xs active:bg-surface-subtle"
                      >
                        <ProductThumbnail photo={d.photo} size={48} />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="truncate text-[14px] font-semibold text-fg-primary">
                              {d.productName}
                            </p>
                            <StatusBadge variant={variant} dot>
                              {DAMAGED_STATUS_LABELS[d.status]}
                            </StatusBadge>
                          </div>
                          <p className="ds-numeric text-[12px] text-fg-muted">
                            {d.reference} · {d.sku} · {d.damageDate}
                          </p>
                          <p className="ds-numeric mt-1 text-[12px] text-fg-secondary">
                            Remaining: <strong>{d.remainingDamagedQty}</strong>{" "}
                            / {d.quantity} {d.unit} · {d.reason}
                          </p>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>

              <div className="hidden overflow-x-auto rounded-lg border border-edge-subtle bg-surface shadow-xs md:block">
                <table className="w-full table-fixed border-collapse text-left">
                  <thead>
                    <tr className="border-b border-edge-subtle bg-surface-subtle text-[12px] font-semibold uppercase tracking-[0.04em] text-fg-secondary">
                      <th className="w-[100px] px-4 py-3">Ref</th>
                      <th className="px-4 py-3">Product</th>
                      <th className="w-[130px] px-3 py-3">Quarantined</th>
                      <th className="w-[160px] px-3 py-3">Reason</th>
                      <th className="w-[150px] px-3 py-3">Status</th>
                      <th className="w-[110px] px-4 py-3">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-edge-subtle text-[13px]">
                    {filteredDamages.map((d) => {
                      const variant =
                        d.status === "resolved"
                          ? "success"
                          : d.status === "partially_resolved"
                            ? "warning"
                            : "error";
                      return (
                        <tr
                          key={d.id}
                          onClick={() => setSelectedDmgId(d.id)}
                          className="cursor-pointer hover:bg-surface-subtle/70"
                        >
                          <td className="ds-numeric px-4 py-3 font-semibold text-fg-primary">
                            {d.reference}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex min-w-0 items-center gap-2.5">
                              <ProductThumbnail photo={d.photo} size={48} />
                              <div className="min-w-0">
                                <p className="truncate font-semibold text-fg-primary">
                                  {d.productName}
                                </p>
                                <p className="ds-numeric text-[12px] text-fg-muted">
                                  {d.sku}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="ds-numeric px-3 py-3 font-semibold text-fg-primary">
                            {d.remainingDamagedQty} / {d.quantity} {d.unit}
                          </td>
                          <td className="truncate px-3 py-3 text-fg-secondary">
                            {d.reason}
                          </td>
                          <td className="px-3 py-3">
                            <StatusBadge variant={variant} dot>
                              {DAMAGED_STATUS_LABELS[d.status]}
                            </StatusBadge>
                          </td>
                          <td className="px-4 py-3 text-[12px] text-fg-muted">
                            {d.damageDate}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      ) : activeTab === "movements" ? (
        <StockMovementHistoryView
          movements={state.movements}
          initialSku={initialSku}
          onOpenProduct={callbacks?.onOpenProduct}
        />
      ) : (
        <StockReconciliationView
          products={state.products}
          role={role}
          actorName={actorName}
          onApply={handleApplyReconciliation}
        />
      )}

      {/* Modals & Sheets */}
      <StockAdjustmentModal
        open={adjModalOpen}
        products={state.products}
        initialSku={initialSku}
        role={role}
        actorName={actorName}
        onClose={() => setAdjModalOpen(false)}
        onSubmit={handleCreateAdjustment}
      />
      <AdjustmentDetailSheet
        record={selectedAdj}
        onClose={() => setSelectedAdj(null)}
      />
      <DamagedStockModal
        open={dmgModalOpen}
        products={state.products}
        initialSku={initialSku}
        role={role}
        actorName={actorName}
        onClose={() => setDmgModalOpen(false)}
        onSubmit={handleRecordDamage}
      />
      <DamageDetailSheet
        record={selectedDmg}
        role={role}
        actorName={actorName}
        onClose={() => setSelectedDmgId(null)}
        onResolve={handleResolveDamage}
      />

      {toast && (
        <div
          role="status"
          className="fixed bottom-[calc(80px+env(safe-area-inset-bottom))] left-1/2 z-[70] flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-2 rounded-full bg-brand-navy px-4 py-2.5 text-[13px] font-semibold text-white shadow-lg lg:bottom-6"
        >
          <CheckCircle2 size={16} className="shrink-0" />
          <span className="truncate">{toast}</span>
        </div>
      )}
    </div>
  );
}
