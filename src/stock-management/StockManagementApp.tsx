import { movementHistory } from "../integration/movements";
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
import {
  CompactSummaryBar,
  FilterSheet,
  FilterTriggerButton,
  StickyBottomAction,
  formatTimeShortIST,
  getDatePresetBounds,
  groupRecordsByDate,
} from "./CompactUI";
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
  catalog?: readonly import("../inventory/inventoryData").InventoryProduct[];
  initialTab?: StockManagementTab;
  initialSku?: string | null;
  initialAction?: StockManagementInitialAction;
  role?: StockPermissionRole;
  actorName?: string;
  callbacks?: StockManagementCallbacks;
  /** Optional external reset trigger from preview shell. */
  resetSignal?: number;
  /** CSS bottom offset class so sticky actions sit cleanly above host bottom navigation. */
  stickyBottomOffsetClass?: string;
}

const TAB_ITEMS: ReadonlyArray<{
  id: StockManagementTab;
  label: string;
  Icon: typeof ClipboardCheck;
}> = [
  { id: "adjustments", label: "Adjust", Icon: ClipboardCheck },
  { id: "damaged", label: "Damaged", Icon: PackageX },
  { id: "movements", label: "History", Icon: History },
  { id: "reconciliation", label: "Verify", Icon: Scale },
];

export function StockManagementApp({
  catalog,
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
  stickyBottomOffsetClass = "bottom-0",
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
  const [state, setState] = useState<StockManagementState>(() => {
    const saved = loadStockManagementState();
    if (!catalog) return saved;
    return {
      ...saved,
      products: catalog
        .filter((p) => !p.archived)
        .map((p) => ({
          sku: p.sku,
          name: p.name,
          category: p.category,
          photo: p.photo ?? null,
          unit: "pcs",
          stock: p.stock,
          damagedQty:
            saved.products.find((s) => s.sku === p.sku)?.damagedQty ?? 0,
        })),
    };
  });
  const [storageError, setStorageError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Adjustment filters & modals
  const [adjQuery, setAdjQuery] = useState("");
  const [adjType, setAdjType] = useState<AdjustmentType | "all">("all");
  const [adjDateFrom, setAdjDateFrom] = useState("");
  const [adjDateTo, setAdjDateTo] = useState("");
  const [adjFilterOpen, setAdjFilterOpen] = useState(false);
  const [draftAdjType, setDraftAdjType] = useState<AdjustmentType | "all">(
    "all",
  );
  const [draftAdjFrom, setDraftAdjFrom] = useState("");
  const [draftAdjTo, setDraftAdjTo] = useState("");
  const [adjModalOpen, setAdjModalOpen] = useState(
    initialAction === "new_adjustment",
  );
  const [selectedAdj, setSelectedAdj] = useState<StockAdjustmentRecord | null>(
    null,
  );

  // Damaged filters & modals
  const [dmgQuery, setDmgQuery] = useState("");
  const [dmgStatus, setDmgStatus] = useState<DamagedStockStatus | "all">("all");
  const [dmgFilterOpen, setDmgFilterOpen] = useState(false);
  const [draftDmgStatus, setDraftDmgStatus] = useState<
    DamagedStockStatus | "all"
  >("all");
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
    const t = window.setTimeout(() => setToast(null), 2600);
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
        if (
          latestMov &&
          latestMov.operationId === res.record.entry.operationId
        ) {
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
        return {
          ok: false,
          error: "Unable to persist reconciliation locally.",
        };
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

  const groupedAdjustments = useMemo(
    () => groupRecordsByDate(filteredAdjustments, (r) => r.timestamp),
    [filteredAdjustments],
  );

  const filteredDamages = useMemo(
    () => filterDamages(state.damages, { query: dmgQuery, status: dmgStatus }),
    [dmgQuery, dmgStatus, state.damages],
  );

  const groupedDamages = useMemo(
    () =>
      groupRecordsByDate(filteredDamages, (d) => d.damageDate || d.timestamp),
    [filteredDamages],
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

  const adjActiveFilters =
    (adjType !== "all" ? 1 : 0) + (adjDateFrom || adjDateTo ? 1 : 0);
  const dmgActiveFilters = dmgStatus !== "all" ? 1 : 0;

  const allowAdj = canPerformStockAdjustment(role);
  const allowDmg = canRecordDamage(role);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-3">
      {storageError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-error-border bg-error-soft px-3 py-2 text-[12px] font-medium text-error-text"
        >
          <AlertCircle size={15} className="mt-0.5 shrink-0" />
          <span>{storageError}</span>
        </div>
      )}

      {/* Equal-width 4-column Tab Bar (no horizontal scrolling on mobile) */}
      <div
        role="tablist"
        aria-label="Stock management sections"
        className="grid grid-cols-4 border-b border-edge-subtle bg-surface md:flex md:gap-1 md:bg-transparent"
      >
        {TAB_ITEMS.map(({ id, label, Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(id)}
              className={[
                "ds-focus-ring flex min-h-[52px] min-w-0 flex-col items-center justify-center gap-0.5 border-b-2 px-1 text-[11px] font-semibold transition-colors md:min-h-[46px] md:flex-row md:gap-1.5 md:px-4 md:text-[13px]",
                active
                  ? "border-brand-primary text-fg-brand"
                  : "border-transparent text-fg-secondary hover:text-fg-primary",
              ].join(" ")}
            >
              <Icon size={17} aria-hidden="true" />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </div>

      {activeTab === "adjustments" ? (
        <section
          className={`flex flex-col gap-3 ${allowAdj ? "pb-24 md:pb-8" : "pb-6"}`}
        >
          {/* Desktop header action only (mobile uses sticky bottom CTA) */}
          <div className="hidden items-center justify-between gap-2 md:flex">
            <h2 className="text-[17px] font-bold text-fg-primary">
              Stock Adjustments
            </h2>
            {allowAdj ? (
              <Button
                variant="primary"
                leadingIcon={<Plus />}
                onClick={() => setAdjModalOpen(true)}
              >
                New Adjustment
              </Button>
            ) : (
              <span className="rounded-full bg-bg-subtle px-3 py-1 text-[12px] font-medium text-fg-muted">
                Read-only role
              </span>
            )}
          </div>

          {!allowAdj && (
            <div className="flex justify-end md:hidden">
              <span className="rounded-full bg-bg-subtle px-2.5 py-1 text-[11px] font-semibold text-fg-muted">
                Read-only role
              </span>
            </div>
          )}

          <CompactSummaryBar
            items={[
              { label: "Records", value: adjStats.total },
              {
                label: "Added",
                value: adjStats.added > 0 ? `+${adjStats.added}` : "0",
                toneClass: "text-success-text",
              },
              {
                label: "Removed",
                value: adjStats.removed > 0 ? `-${adjStats.removed}` : "0",
                toneClass: "text-warning-text",
              },
              {
                label: "Review",
                value: adjStats.negative,
                toneClass:
                  adjStats.negative > 0 ? "text-error-text" : "text-fg-muted",
              },
            ]}
          />

          {/* Single-row Search + Filter button */}
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <SearchInput
                value={adjQuery}
                onChange={setAdjQuery}
                placeholder="Search products, SKU or ref..."
              />
            </div>
            <FilterTriggerButton
              activeCount={adjActiveFilters}
              onClick={() => {
                setDraftAdjType(adjType);
                setDraftAdjFrom(adjDateFrom);
                setDraftAdjTo(adjDateTo);
                setAdjFilterOpen(true);
              }}
            />
          </div>

          {filteredAdjustments.length === 0 ? (
            <div className="flex flex-col items-center gap-1.5 rounded-lg border border-edge-subtle bg-surface px-4 py-8 text-center">
              <SearchX size={22} className="text-fg-muted" />
              <p className="text-[14px] font-semibold text-fg-primary">
                No adjustments found
              </p>
              <p className="text-[12px] text-fg-muted">
                Clear filters or record a new adjustment.
              </p>
            </div>
          ) : (
            <>
              {/* Mobile: Date-grouped compact rows */}
              <div className="flex flex-col gap-3 md:hidden">
                {groupedAdjustments.map((group) => (
                  <div key={group.key} className="flex flex-col gap-1">
                    <h3 className="px-0.5 text-[11px] font-bold uppercase tracking-[0.04em] text-fg-muted">
                      {group.label}
                    </h3>
                    <ul className="divide-y divide-edge-subtle overflow-hidden rounded-lg border border-edge-subtle bg-surface">
                      {group.items.map((rec) => (
                        <li key={rec.id}>
                          <button
                            type="button"
                            onClick={() => setSelectedAdj(rec)}
                            className="ds-focus-ring flex min-h-[78px] w-full items-center gap-2.5 px-3 py-2 text-left active:bg-surface-subtle"
                          >
                            <ProductThumbnail photo={rec.photo} size={42} />
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-[14px] font-semibold leading-snug text-fg-primary">
                                {rec.productName}
                              </p>
                              <p className="truncate text-[12px] leading-snug text-fg-muted">
                                <span className="ds-numeric">{rec.sku}</span> ·{" "}
                                {ADJUSTMENT_TYPE_LABELS[rec.type]}
                              </p>
                              <p className="ds-numeric mt-0.5 truncate text-[12px] text-fg-secondary">
                                {formatTrackedStockShort(
                                  rec.beforeStock,
                                  rec.unit,
                                )}{" "}
                                →{" "}
                                <strong
                                  className={
                                    rec.isNegativeResult
                                      ? "text-error-text"
                                      : "text-fg-primary"
                                  }
                                >
                                  {formatTrackedStockShort(
                                    rec.afterStock,
                                    rec.unit,
                                  )}
                                </strong>{" "}
                                · {rec.reason}
                              </p>
                            </div>
                            <div className="shrink-0 text-right">
                              <p
                                className={[
                                  "ds-numeric text-[14px] font-bold leading-tight",
                                  rec.quantityDelta === null
                                    ? "text-info-text"
                                    : rec.quantityDelta > 0
                                      ? "text-success-text"
                                      : "text-warning-text",
                                ].join(" ")}
                              >
                                {rec.quantityDelta === null
                                  ? "Status"
                                  : rec.quantityDelta > 0
                                    ? `+${rec.quantityDelta}`
                                    : rec.quantityDelta}
                              </p>
                              <p className="ds-numeric mt-1 text-[11px] text-fg-muted">
                                {formatTimeShortIST(rec.timestamp)}
                              </p>
                            </div>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>

              {/* Desktop table preserved */}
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
                            <ProductThumbnail photo={rec.photo} size={40} />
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

          {/* Mobile sticky primary action */}
          {allowAdj && (
            <div className="md:hidden">
              <StickyBottomAction bottomOffsetClass={stickyBottomOffsetClass}>
                <Button
                  variant="primary"
                  fullWidth
                  leadingIcon={<Plus />}
                  onClick={() => setAdjModalOpen(true)}
                  className="!min-h-[48px]"
                >
                  New Adjustment
                </Button>
              </StickyBottomAction>
            </div>
          )}

          <FilterSheet
            open={adjFilterOpen}
            title="Filter Adjustments"
            onClose={() => setAdjFilterOpen(false)}
            onReset={() => {
              setDraftAdjType("all");
              setDraftAdjFrom("");
              setDraftAdjTo("");
            }}
            onApply={() => {
              setAdjType(draftAdjType);
              setAdjDateFrom(draftAdjFrom);
              setAdjDateTo(draftAdjTo);
              setAdjFilterOpen(false);
            }}
          >
            <div className="flex flex-col gap-1.5">
              <label className="text-[12px] font-semibold text-fg-secondary">
                Adjustment Type
              </label>
              <select
                value={draftAdjType}
                onChange={(e) =>
                  setDraftAdjType(e.target.value as AdjustmentType | "all")
                }
                className="ds-focus-ring min-h-touch w-full rounded-md border border-edge-default bg-surface px-3 text-[14px] font-medium text-fg-primary"
              >
                <option value="all">All Types</option>
                <option value="add">Add Stock</option>
                <option value="remove">Remove Stock</option>
                <option value="set_count">Set Physical Count</option>
                <option value="set_manual">Manual Status</option>
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-[12px] font-semibold text-fg-secondary">
                Date Presets
              </span>
              <div className="grid grid-cols-4 gap-1.5">
                {(
                  [
                    { id: "all", label: "All" },
                    { id: "today", label: "Today" },
                    { id: "7d", label: "7 Days" },
                    { id: "30d", label: "30 Days" },
                  ] as const
                ).map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      const b = getDatePresetBounds(preset.id);
                      setDraftAdjFrom(b.from);
                      setDraftAdjTo(b.to);
                    }}
                    className="ds-focus-ring min-h-[40px] rounded-md border border-edge-default bg-surface text-[12px] font-semibold text-fg-secondary hover:bg-surface-subtle"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="flex flex-col gap-1">
                <label className="text-[12px] font-semibold text-fg-secondary">
                  Start Date
                </label>
                <input
                  type="date"
                  value={draftAdjFrom}
                  onChange={(e) => setDraftAdjFrom(e.target.value)}
                  className="ds-focus-ring min-h-touch w-full rounded-md border border-edge-default bg-surface px-2.5 text-[13px] text-fg-primary"
                />
              </div>
              <div className="flex flex-col gap-1">
                <label className="text-[12px] font-semibold text-fg-secondary">
                  End Date
                </label>
                <input
                  type="date"
                  value={draftAdjTo}
                  onChange={(e) => setDraftAdjTo(e.target.value)}
                  className="ds-focus-ring min-h-touch w-full rounded-md border border-edge-default bg-surface px-2.5 text-[13px] text-fg-primary"
                />
              </div>
            </div>
          </FilterSheet>
        </section>
      ) : activeTab === "damaged" ? (
        <section
          className={`flex flex-col gap-3 ${allowDmg ? "pb-24 md:pb-8" : "pb-6"}`}
        >
          {/* Desktop header action only */}
          <div className="hidden items-center justify-between gap-2 md:flex">
            <h2 className="text-[17px] font-bold text-fg-primary">
              Damaged Stock
            </h2>
            {allowDmg ? (
              <Button
                variant="primary"
                leadingIcon={<Plus />}
                onClick={() => setDmgModalOpen(true)}
              >
                Record Damage
              </Button>
            ) : (
              <span className="rounded-full bg-bg-subtle px-3 py-1 text-[12px] font-medium text-fg-muted">
                Read-only role
              </span>
            )}
          </div>

          {!allowDmg && (
            <div className="flex justify-end md:hidden">
              <span className="rounded-full bg-bg-subtle px-2.5 py-1 text-[11px] font-semibold text-fg-muted">
                Read-only role
              </span>
            </div>
          )}

          <CompactSummaryBar
            items={[
              {
                label: "Active",
                value: dmgStats.quarantined,
                toneClass: "text-warning-text",
              },
              {
                label: "Restored",
                value: dmgStats.repaired,
                toneClass: "text-success-text",
              },
              { label: "Disposed", value: dmgStats.scrapped },
              {
                label: "Returned",
                value: dmgStats.returned,
                toneClass: "text-info-text",
              },
            ]}
          />

          {/* Single-row Search + Filter button */}
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <SearchInput
                value={dmgQuery}
                onChange={setDmgQuery}
                placeholder="Search damaged products or SKU..."
              />
            </div>
            <FilterTriggerButton
              activeCount={dmgActiveFilters}
              onClick={() => {
                setDraftDmgStatus(dmgStatus);
                setDmgFilterOpen(true);
              }}
            />
          </div>

          {filteredDamages.length === 0 ? (
            <div className="flex flex-col items-center gap-1.5 rounded-lg border border-edge-subtle bg-surface px-4 py-8 text-center">
              <SearchX size={22} className="text-fg-muted" />
              <p className="text-[14px] font-semibold text-fg-primary">
                No damage records found
              </p>
              <p className="text-[12px] text-fg-muted">
                Record damaged units to track quarantine and resolutions.
              </p>
            </div>
          ) : (
            <>
              {/* Mobile: Date-grouped compact rows */}
              <div className="flex flex-col gap-3 md:hidden">
                {groupedDamages.map((group) => (
                  <div key={group.key} className="flex flex-col gap-1">
                    <h3 className="px-0.5 text-[11px] font-bold uppercase tracking-[0.04em] text-fg-muted">
                      {group.label}
                    </h3>
                    <ul className="divide-y divide-edge-subtle overflow-hidden rounded-lg border border-edge-subtle bg-surface">
                      {group.items.map((d) => {
                        const statusColor =
                          d.status === "resolved"
                            ? "bg-success-soft text-success-text"
                            : d.status === "partially_resolved"
                              ? "bg-warning-soft text-warning-text"
                              : "bg-error-soft text-error-text";
                        return (
                          <li key={d.id}>
                            <button
                              type="button"
                              onClick={() => setSelectedDmgId(d.id)}
                              className="ds-focus-ring flex min-h-[78px] w-full items-center gap-2.5 px-3 py-2 text-left active:bg-surface-subtle"
                            >
                              <ProductThumbnail photo={d.photo} size={42} />
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-[14px] font-semibold leading-snug text-fg-primary">
                                  {d.productName}
                                </p>
                                <p className="truncate text-[12px] leading-snug text-fg-muted">
                                  <span className="ds-numeric">{d.sku}</span> ·{" "}
                                  {d.reason}
                                </p>
                                <div className="mt-1 flex items-center gap-1.5">
                                  <span
                                    className={`rounded px-1.5 py-0.2 text-[10px] font-semibold ${statusColor}`}
                                  >
                                    {DAMAGED_STATUS_LABELS[d.status]}
                                  </span>
                                  <span className="ds-numeric text-[11px] text-fg-muted">
                                    {d.reference}
                                  </span>
                                </div>
                              </div>
                              <div className="shrink-0 text-right">
                                <p className="ds-numeric text-[14px] font-bold leading-tight text-warning-text">
                                  {d.remainingDamagedQty}/{d.quantity}
                                </p>
                                <p className="mt-1 text-[11px] text-fg-muted">
                                  left
                                </p>
                              </div>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </div>

              {/* Desktop table preserved */}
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
                              <ProductThumbnail photo={d.photo} size={40} />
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

          {/* Mobile sticky primary action */}
          {allowDmg && (
            <div className="md:hidden">
              <StickyBottomAction bottomOffsetClass={stickyBottomOffsetClass}>
                <Button
                  variant="primary"
                  fullWidth
                  leadingIcon={<Plus />}
                  onClick={() => setDmgModalOpen(true)}
                  className="!min-h-[48px]"
                >
                  Record Damage
                </Button>
              </StickyBottomAction>
            </div>
          )}

          <FilterSheet
            open={dmgFilterOpen}
            title="Filter Damaged Stock"
            onClose={() => setDmgFilterOpen(false)}
            onReset={() => setDraftDmgStatus("all")}
            onApply={() => {
              setDmgStatus(draftDmgStatus);
              setDmgFilterOpen(false);
            }}
          >
            <div className="flex flex-col gap-2">
              <span className="text-[12px] font-semibold text-fg-secondary">
                Status
              </span>
              {(
                [
                  { id: "all", label: "All Records" },
                  { id: "quarantined", label: "Quarantined" },
                  { id: "partially_resolved", label: "Partially Resolved" },
                  { id: "resolved", label: "Resolved" },
                ] as const
              ).map((opt) => {
                const active = draftDmgStatus === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setDraftDmgStatus(opt.id)}
                    className={[
                      "ds-focus-ring flex min-h-touch items-center justify-between rounded-md border px-3 text-left text-[14px] font-semibold",
                      active
                        ? "border-brand-primary bg-brand-primary/10 text-fg-brand"
                        : "border-edge-default bg-surface text-fg-primary hover:bg-surface-subtle",
                    ].join(" ")}
                  >
                    <span>{opt.label}</span>
                    {active && <CheckCircle2 size={16} aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          </FilterSheet>
        </section>
      ) : activeTab === "movements" ? (
        <StockMovementHistoryView
          movements={catalog ? movementHistory(state) : state.movements}
          initialSku={initialSku}
          onOpenProduct={callbacks?.onOpenProduct}
        />
      ) : (
        <StockReconciliationView
          products={state.products}
          role={role}
          actorName={actorName}
          onApply={handleApplyReconciliation}
          bottomOffsetClass={stickyBottomOffsetClass}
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
          className="fixed bottom-[calc(80px+env(safe-area-inset-bottom))] left-1/2 z-[70] flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-2 rounded-full bg-brand-navy px-4 py-2 text-[13px] font-semibold text-white shadow-lg lg:bottom-6"
        >
          <CheckCircle2 size={15} className="shrink-0" />
          <span className="truncate">{toast}</span>
        </div>
      )}
    </div>
  );
}
