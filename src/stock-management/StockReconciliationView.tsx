import { AlertTriangle, CheckCircle2, ClipboardCheck, X } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Button, SearchInput } from "../design-system/components";
import { ProductThumbnail } from "../home/ProductThumbnail";
import {
  MANUAL_STOCK_LEVELS,
  type ManualStockLevel,
} from "../home/stockAlerts";
import {
  CompactSummaryBar,
  FilterSheet,
  FilterTriggerButton,
  StickyBottomAction,
} from "./CompactUI";
import {
  canPerformStockAdjustment,
  computeReconciliationPreview,
  formatTrackedStockShort,
} from "./stockRules";
import { createOperationId } from "./storage";
import {
  ADJUSTMENT_REASONS,
  type ApplyReconciliationInput,
  type ReconciliationDraftItem,
  type StockManagedProduct,
  type StockPermissionRole,
} from "./types";

type ReconFilter = "all" | "differences" | "negative" | "counted" | "manual";

export interface StockReconciliationViewProps {
  products: readonly StockManagedProduct[];
  role: StockPermissionRole;
  actorName: string;
  onApply: (input: ApplyReconciliationInput) => { ok: boolean; error?: string };
  bottomOffsetClass?: string;
}

export function StockReconciliationView({
  products,
  role,
  actorName,
  onApply,
  bottomOffsetClass = "bottom-0",
}: StockReconciliationViewProps) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<ReconFilter>("all");
  const [filterOpen, setFilterOpen] = useState(false);
  const [draftFilter, setDraftFilter] = useState<ReconFilter>("all");

  const [drafts, setDrafts] = useState<
    Record<string, { countedInput?: string; manualLevel?: ManualStockLevel }>
  >({});
  const [reason, setReason] = useState<string>("Physical Count");
  const [notes, setNotes] = useState("");
  const [reviewOpen, setReviewOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const opIdRef = useRef(createOperationId("rec"));

  const allowed = canPerformStockAdjustment(role);

  const previews = useMemo(
    () =>
      products
        .filter((p) => !p.archived)
        .map((p) => ({
          product: p,
          preview: computeReconciliationPreview(p, drafts[p.sku]),
        })),
    [drafts, products],
  );

  const stats = useMemo(() => {
    let negative = 0;
    let excess = 0;
    let shortage = 0;
    let manualChanged = 0;
    for (const row of previews) {
      if (row.preview.isNegativeRecorded) negative += 1;
      if (row.preview.status === "excess") excess += 1;
      if (row.preview.status === "shortage") shortage += 1;
      if (row.preview.status === "manual_change") manualChanged += 1;
    }
    return {
      negative,
      excess,
      shortage,
      pending: excess + shortage + manualChanged,
    };
  }, [previews]);

  const visibleRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return previews.filter(({ product, preview }) => {
      if (filter === "negative" && !preview.isNegativeRecorded) return false;
      if (filter === "counted" && product.stock.mode !== "counted")
        return false;
      if (filter === "manual" && product.stock.mode !== "manual") return false;
      if (
        filter === "differences" &&
        preview.status !== "excess" &&
        preview.status !== "shortage" &&
        preview.status !== "manual_change" &&
        preview.status !== "invalid"
      ) {
        return false;
      }
      if (q) {
        return (
          product.name.toLowerCase().includes(q) ||
          product.sku.toLowerCase().includes(q) ||
          product.category.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [filter, previews, query]);

  const changedEntries = useMemo<ReconciliationDraftItem[]>(() => {
    return previews
      .filter(
        ({ preview }) =>
          preview.status === "excess" ||
          preview.status === "shortage" ||
          preview.status === "manual_change",
      )
      .map(({ product }) => ({
        sku: product.sku,
        countedInput: drafts[product.sku]?.countedInput,
        manualLevel: drafts[product.sku]?.manualLevel,
        reason,
        notes,
      }));
  }, [drafts, notes, previews, reason]);

  const hasInvalid = previews.some((r) => r.preview.status === "invalid");

  const handleConfirm = () => {
    if (submitting) return;
    if (!reason.trim()) {
      setError("Select or enter a reconciliation reason.");
      return;
    }
    setSubmitting(true);
    const res = onApply({
      operationId: opIdRef.current,
      entries: changedEntries,
      actor: actorName,
      actorRole: role,
    });
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error ?? "Unable to apply reconciliation.");
      return;
    }
    opIdRef.current = createOperationId("rec");
    setDrafts({});
    setNotes("");
    setError(null);
    setReviewOpen(false);
  };

  return (
    <section
      className={`flex flex-col gap-3 ${changedEntries.length > 0 || hasInvalid ? "pb-24" : "pb-6"}`}
    >
      <CompactSummaryBar
        items={[
          { label: "Pending", value: stats.pending },
          {
            label: "Excess",
            value: `+${stats.excess}`,
            toneClass: "text-success-text",
          },
          {
            label: "Short",
            value: stats.shortage > 0 ? `-${stats.shortage}` : "0",
            toneClass: "text-warning-text",
          },
          {
            label: "Negative",
            value: stats.negative,
            toneClass: stats.negative > 0 ? "text-error-text" : "text-fg-muted",
          },
        ]}
      />

      {stats.negative > 0 && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-error-border bg-error-soft px-3 py-2 text-[12px] font-medium text-error-text"
        >
          <AlertTriangle size={15} className="mt-0.5 shrink-0" />
          <span>
            {stats.negative} negative balance{stats.negative === 1 ? "" : "s"}{" "}
            need review.
          </span>
        </div>
      )}

      {/* Single-row search + filter trigger */}
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="Search products or SKU..."
          />
        </div>
        <FilterTriggerButton
          activeCount={filter !== "all" ? 1 : 0}
          onClick={() => {
            setDraftFilter(filter);
            setFilterOpen(true);
          }}
        />
      </div>

      {/* Compact Product List */}
      <ul className="divide-y divide-edge-subtle overflow-hidden rounded-lg border border-edge-subtle bg-surface">
        {visibleRows.map(({ product, preview }) => {
          const draft = drafts[product.sku];
          return (
            <li
              key={product.sku}
              className={
                preview.isNegativeRecorded ? "bg-error-soft/25" : "bg-surface"
              }
            >
              <div className="flex min-h-[78px] items-center gap-2.5 px-3 py-2">
                <ProductThumbnail photo={product.photo} size={42} />

                <div className="min-w-0 flex-1">
                  <p className="truncate text-[14px] font-semibold leading-snug text-fg-primary">
                    {product.name}
                  </p>
                  <p className="ds-numeric text-[12px] leading-snug text-fg-muted">
                    {product.sku} · Rec:{" "}
                    <strong
                      className={
                        preview.isNegativeRecorded
                          ? "text-error-text"
                          : "text-fg-primary"
                      }
                    >
                      {formatTrackedStockShort(product.stock, product.unit)}
                    </strong>
                    {product.damagedQty > 0 && (
                      <span className="text-warning-text">
                        {" "}
                        · {product.damagedQty} dmg
                      </span>
                    )}
                  </p>
                  <div className="mt-0.5 flex items-center gap-1.5">
                    {preview.isNegativeRecorded && (
                      <span className="rounded bg-error-soft px-1.5 py-0.2 text-[10px] font-semibold text-error-text">
                        Negative
                      </span>
                    )}
                    {preview.status === "excess" && (
                      <span className="ds-numeric text-[11px] font-bold text-success-text">
                        +{preview.difference} excess
                      </span>
                    )}
                    {preview.status === "shortage" && (
                      <span className="ds-numeric text-[11px] font-bold text-warning-text">
                        {preview.difference} short
                      </span>
                    )}
                    {preview.status === "manual_change" && (
                      <span className="text-[11px] font-semibold text-info-text">
                        Status updated
                      </span>
                    )}
                    {preview.status === "invalid" && (
                      <span className="text-[11px] font-semibold text-error-text">
                        Invalid count
                      </span>
                    )}
                  </div>
                </div>

                <div className="shrink-0">
                  {product.stock.mode === "counted" ? (
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      aria-label={`Physical count for ${product.name}`}
                      disabled={!allowed}
                      value={draft?.countedInput ?? ""}
                      placeholder={
                        product.stock.qty === null
                          ? "0"
                          : String(product.stock.qty)
                      }
                      onChange={(e) => {
                        setError(null);
                        setDrafts((prev) => ({
                          ...prev,
                          [product.sku]: {
                            ...prev[product.sku],
                            countedInput: e.target.value,
                          },
                        }));
                      }}
                      className="ds-focus-ring ds-numeric min-h-touch w-[72px] scroll-mb-40 scroll-mt-20 rounded-md border border-edge-default bg-surface px-2 text-right text-base font-bold text-fg-primary disabled:opacity-60 sm:w-[88px]"
                    />
                  ) : (
                    <select
                      aria-label={`Manual status for ${product.name}`}
                      disabled={!allowed}
                      value={
                        draft?.manualLevel ?? product.stock.level ?? "Medium"
                      }
                      onChange={(e) => {
                        setError(null);
                        setDrafts((prev) => ({
                          ...prev,
                          [product.sku]: {
                            ...prev[product.sku],
                            manualLevel: e.target.value as ManualStockLevel,
                          },
                        }));
                      }}
                      className="ds-focus-ring min-h-touch max-w-[104px] rounded-md border border-edge-default bg-surface px-1.5 text-[12px] font-semibold text-fg-primary disabled:opacity-60"
                    >
                      {MANUAL_STOCK_LEVELS.map((lvl) => (
                        <option key={lvl} value={lvl}>
                          {lvl}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      {/* Sticky Review Changes only when pending changes exist */}
      {allowed && (changedEntries.length > 0 || hasInvalid) && (
        <StickyBottomAction bottomOffsetClass={bottomOffsetClass}>
          <Button
            variant="outline"
            onClick={() => setDrafts({})}
            className="!min-h-[48px] shrink-0"
          >
            Clear
          </Button>
          <Button
            variant="primary"
            fullWidth
            leadingIcon={<ClipboardCheck />}
            disabled={changedEntries.length === 0 || hasInvalid}
            onClick={() => {
              setError(null);
              setReviewOpen(true);
            }}
            className="!min-h-[48px]"
          >
            {hasInvalid
              ? "Fix Invalid Counts"
              : `Review Changes (${changedEntries.length})`}
          </Button>
        </StickyBottomAction>
      )}

      {/* Filter Bottom Sheet */}
      <FilterSheet
        open={filterOpen}
        title="Filter Verification List"
        onClose={() => setFilterOpen(false)}
        onReset={() => setDraftFilter("all")}
        onApply={() => {
          setFilter(draftFilter);
          setFilterOpen(false);
        }}
      >
        <div className="flex flex-col gap-2">
          <span className="text-[12px] font-semibold text-fg-secondary">
            Show Products
          </span>
          {(
            [
              { id: "all", label: "All Active Products" },
              {
                id: "differences",
                label: `With Differences (${stats.pending})`,
              },
              { id: "negative", label: `Negative Stock (${stats.negative})` },
              { id: "counted", label: "Counted Stock Only" },
              { id: "manual", label: "Manual Stock Only" },
            ] as const
          ).map((opt) => {
            const active = draftFilter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => setDraftFilter(opt.id)}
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

      {/* Review & Confirm Modal */}
      {reviewOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="presentation"
            onClick={() => setReviewOpen(false)}
            className="fixed inset-0 z-50 flex items-end justify-center bg-[#142338]/45 md:items-center md:p-4"
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Confirm Stock Reconciliation"
              onClick={(e) => e.stopPropagation()}
              className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-edge-subtle bg-surface shadow-lg md:rounded-xl"
            >
              <div className="flex min-h-[54px] shrink-0 items-center justify-between border-b border-edge-subtle px-4 py-2">
                <h3 className="text-[16px] font-bold text-fg-primary">
                  Confirm Reconciliation ({changedEntries.length})
                </h3>
                <button
                  type="button"
                  aria-label="Close"
                  onClick={() => setReviewOpen(false)}
                  className="ds-focus-ring inline-flex h-touch w-touch items-center justify-center rounded-md text-fg-muted hover:bg-bg-subtle"
                >
                  <X size={20} aria-hidden="true" />
                </button>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
                <div className="flex flex-col gap-3">
                  {error && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-md border border-error-border bg-error-soft px-3 py-2 text-[12px] font-medium text-error-text"
                    >
                      <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                      <span>{error}</span>
                    </div>
                  )}

                  <ul className="divide-y divide-edge-subtle rounded-lg border border-edge-subtle text-[13px]">
                    {previews
                      .filter(
                        ({ preview }) =>
                          preview.status === "excess" ||
                          preview.status === "shortage" ||
                          preview.status === "manual_change",
                      )
                      .map(({ product, preview }) => (
                        <li
                          key={product.sku}
                          className="flex items-center justify-between gap-3 px-3 py-2.5"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-fg-primary">
                              {product.name}
                            </p>
                            <p className="ds-numeric text-[11px] text-fg-muted">
                              {product.sku}
                            </p>
                          </div>
                          <p className="ds-numeric shrink-0 text-[12px] text-fg-primary">
                            {formatTrackedStockShort(
                              preview.recordedStock,
                              product.unit,
                            )}{" "}
                            →{" "}
                            <strong>
                              {formatTrackedStockShort(
                                preview.physicalStock,
                                product.unit,
                              )}
                            </strong>
                          </p>
                        </li>
                      ))}
                  </ul>

                  <div className="flex flex-col gap-1">
                    <label className="text-[12px] font-semibold text-fg-secondary">
                      Reason *
                    </label>
                    <select
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      className="ds-focus-ring min-h-touch w-full rounded-md border border-edge-default bg-surface px-3 text-[14px] text-fg-primary"
                    >
                      {ADJUSTMENT_REASONS.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-col gap-1">
                    <label className="text-[12px] font-semibold text-fg-secondary">
                      Notes (Optional)
                    </label>
                    <input
                      type="text"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="e.g. Monthly shelf verification"
                      className="ds-focus-ring min-h-touch w-full rounded-md border border-edge-default bg-surface px-3 text-[14px] text-fg-primary"
                    />
                  </div>

                  <p className="rounded-md bg-bg-subtle px-3 py-2 text-[12px] text-fg-secondary">
                    Corrections are saved as new adjustment and movement
                    records. Historical records are never overwritten.
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 gap-2 border-t border-edge-subtle bg-surface px-4 pt-3 pb-[calc(0.875rem+env(safe-area-inset-bottom))]">
                <Button
                  variant="outline"
                  fullWidth
                  onClick={() => setReviewOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  fullWidth
                  leadingIcon={<CheckCircle2 />}
                  disabled={submitting}
                  onClick={handleConfirm}
                >
                  Confirm &amp; Record
                </Button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </section>
  );
}
