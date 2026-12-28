import { AlertTriangle, CheckCircle2, ClipboardCheck, X } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Button, SearchInput, StatusBadge } from "../design-system/components";
import { ProductThumbnail } from "../home/ProductThumbnail";
import { MANUAL_STOCK_LEVELS, type ManualStockLevel } from "../home/stockAlerts";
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
}

export function StockReconciliationView({
  products,
  role,
  actorName,
  onApply,
}: StockReconciliationViewProps) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<ReconFilter>("all");
  const [drafts, setDrafts] = useState<Record<string, { countedInput?: string; manualLevel?: ManualStockLevel }>>({});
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
      if (filter === "counted" && product.stock.mode !== "counted") return false;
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
    <section className="flex flex-col gap-4 pb-20">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-[18px] font-bold text-fg-primary">
            Stock Reconciliation
          </h2>
          <p className="text-[12px] text-fg-muted">
            Compare recorded balances with physical count · creates new movement entries
          </p>
        </div>
        {!allowed && (
          <span className="rounded-full bg-bg-subtle px-3 py-1.5 text-[12px] font-medium text-fg-muted">
            Read-only role
          </span>
        )}
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-lg border border-edge-subtle bg-surface p-3 shadow-xs">
          <p className="text-[12px] text-fg-muted">Pending Changes</p>
          <p className="ds-numeric mt-0.5 text-[22px] font-bold text-fg-primary">
            {stats.pending}
          </p>
        </div>
        <div className="rounded-lg border border-edge-subtle bg-surface p-3 shadow-xs">
          <p className="text-[12px] text-fg-muted">Excess (+)</p>
          <p className="ds-numeric mt-0.5 text-[22px] font-bold text-success-text">
            {stats.excess}
          </p>
        </div>
        <div className="rounded-lg border border-edge-subtle bg-surface p-3 shadow-xs">
          <p className="text-[12px] text-fg-muted">Shortage (-)</p>
          <p className="ds-numeric mt-0.5 text-[22px] font-bold text-warning-text">
            {stats.shortage}
          </p>
        </div>
        <div className="rounded-lg border border-edge-subtle bg-surface p-3 shadow-xs">
          <p className="text-[12px] text-fg-muted">Negative Review</p>
          <p
            className={`ds-numeric mt-0.5 text-[22px] font-bold ${stats.negative > 0 ? "text-error-text" : "text-fg-muted"}`}
          >
            {stats.negative}
          </p>
        </div>
      </div>

      {stats.negative > 0 && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-error-border bg-error-soft px-3.5 py-2.5 text-[13px] text-error-text"
        >
          <AlertTriangle size={16} className="mt-0.5 shrink-0" />
          <span>
            {stats.negative} product{stats.negative === 1 ? " has" : "s have"} negative recorded stock. Verify physical counts and apply a correction.
          </span>
        </div>
      )}

      {/* Search & Filters */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="w-full sm:max-w-xs">
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="Search products or SKU"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: "all", label: "All" },
              { id: "differences", label: `Differences (${stats.pending})` },
              { id: "negative", label: `Negative (${stats.negative})` },
              { id: "counted", label: "Counted" },
              { id: "manual", label: "Manual" },
            ] as const
          ).map((f) => {
            const active = filter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(f.id)}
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

      {/* Product Rows */}
      <div className="flex flex-col gap-2">
        {visibleRows.map(({ product, preview }) => {
          const draft = drafts[product.sku];
          return (
            <div
              key={product.sku}
              className={[
                "flex flex-col gap-3 rounded-lg border bg-surface p-3 shadow-xs sm:flex-row sm:items-center",
                preview.isNegativeRecorded
                  ? "border-error-border bg-error-soft/20"
                  : "border-edge-subtle",
              ].join(" ")}
            >
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <ProductThumbnail photo={product.photo} size={48} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="truncate text-[14px] font-semibold text-fg-primary">
                      {product.name}
                    </p>
                    {preview.isNegativeRecorded && (
                      <StatusBadge variant="error" dot>
                        Negative
                      </StatusBadge>
                    )}
                    {product.stock.mode === "manual" && (
                      <StatusBadge variant="neutral">Manual</StatusBadge>
                    )}
                  </div>
                  <p className="ds-numeric text-[12px] text-fg-muted">
                    {product.sku} · Recorded:{" "}
                    <strong
                      className={preview.isNegativeRecorded ? "text-error-text" : "text-fg-primary"}
                    >
                      {formatTrackedStockShort(product.stock, product.unit)}
                    </strong>
                    {product.damagedQty > 0 && (
                      <span className="text-warning-text">
                        {" "}
                        · {product.damagedQty} quarantined
                      </span>
                    )}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 sm:justify-end">
                {product.stock.mode === "counted" ? (
                  <label className="flex items-center gap-2">
                    <span className="text-[12px] font-medium text-fg-muted">
                      Physical
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      disabled={!allowed}
                      value={draft?.countedInput ?? ""}
                      placeholder={
                        product.stock.qty === null ? "0" : String(product.stock.qty)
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
                      className="ds-focus-ring ds-numeric min-h-touch w-24 rounded-md border border-edge-default bg-surface px-2.5 text-right text-[15px] font-semibold text-fg-primary disabled:opacity-60"
                    />
                  </label>
                ) : (
                  <select
                    aria-label={`Manual status for ${product.name}`}
                    disabled={!allowed}
                    value={draft?.manualLevel ?? product.stock.level ?? "Medium"}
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
                    className="ds-focus-ring min-h-touch rounded-md border border-edge-default bg-surface px-2.5 text-[13px] font-semibold text-fg-primary disabled:opacity-60"
                  >
                    {MANUAL_STOCK_LEVELS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {lvl}
                      </option>
                    ))}
                  </select>
                )}

                <div className="min-w-[84px] text-right">
                  {preview.status === "excess" && (
                    <StatusBadge variant="success">
                      +{preview.difference} Excess
                    </StatusBadge>
                  )}
                  {preview.status === "shortage" && (
                    <StatusBadge variant="warning">
                      {preview.difference} Short
                    </StatusBadge>
                  )}
                  {preview.status === "manual_change" && (
                    <StatusBadge variant="info">Updated</StatusBadge>
                  )}
                  {preview.status === "invalid" && (
                    <span className="text-[11px] font-semibold text-error-text">
                      Invalid
                    </span>
                  )}
                  {preview.status === "match" && (
                    <span className="text-[12px] text-fg-muted">No change</span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Sticky Action Bar */}
      {allowed && (changedEntries.length > 0 || hasInvalid) && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-edge-subtle bg-surface/95 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
            <div className="text-[13px]">
              <strong className="ds-numeric text-fg-primary">
                {changedEntries.length}
              </strong>{" "}
              <span className="text-fg-secondary">
                item{changedEntries.length === 1 ? "" : "s"} ready to reconcile
              </span>
              {hasInvalid && (
                <p className="text-[11px] font-semibold text-error-text">
                  Fix invalid count entries before reviewing.
                </p>
              )}
            </div>
            <div className="flex items-center gap-2">
              <Button variant="outline" onClick={() => setDrafts({})}>
                Clear
              </Button>
              <Button
                variant="primary"
                leadingIcon={<ClipboardCheck />}
                disabled={changedEntries.length === 0 || hasInvalid}
                onClick={() => {
                  setError(null);
                  setReviewOpen(true);
                }}
              >
                Review &amp; Apply
              </Button>
            </div>
          </div>
        </div>
      )}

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
                            {formatTrackedStockShort(preview.recordedStock, product.unit)} →{" "}
                            <strong>
                              {formatTrackedStockShort(preview.physicalStock, product.unit)}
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
                    Corrections are saved as new adjustment and movement records. Historical records are never overwritten.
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
