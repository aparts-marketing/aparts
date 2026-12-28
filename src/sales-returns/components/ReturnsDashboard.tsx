import { Plus, RotateCcw, SlidersHorizontal, X } from "lucide-react";
import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { Button, SearchInput, StatusBadge } from "../../design-system";
import { formatINRPaise } from "../../home/CurrencyFormatter";
import { computeDashboardSummary } from "../returnLogic";
import type { ReturnDraft, SalesReturnRecord } from "../types";

export interface ReturnsDashboardProps {
  records: readonly SalesReturnRecord[];
  savedDraft: ReturnDraft | null;
  onNewReturn: () => void;
  onResumeDraft: () => void;
  onDiscardDraft: () => void;
}

type StatusFilter = "all" | "pending_resolution" | "resolved";

export function ReturnsDashboard({
  records,
  savedDraft,
  onNewReturn,
  onResumeDraft,
  onDiscardDraft,
}: ReturnsDashboardProps) {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);

  const summary = useMemo(() => computeDashboardSummary(records), [records]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return records.filter((r) => {
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.returnRef.toLowerCase().includes(q) ||
        r.invoiceNumber.toLowerCase().includes(q) ||
        r.customerName.toLowerCase().includes(q) ||
        r.reasonSummary.toLowerCase().includes(q)
      );
    });
  }, [query, records, statusFilter]);

  return (
    <div className="flex flex-col gap-3">
      {/* Saved Draft Banner */}
      {savedDraft && savedDraft.invoiceId && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-info-border bg-info-soft px-3.5 py-2.5 text-[12px] text-info-text"
        >
          <span className="inline-flex items-center gap-1.5 font-semibold">
            <RotateCcw size={15} />
            Unfinished return draft saved
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onDiscardDraft}
              className="ds-focus-ring rounded px-2 py-1 font-semibold text-fg-secondary hover:bg-surface"
            >
              Discard
            </button>
            <Button
              type="button"
              variant="primary"
              onClick={onResumeDraft}
              className="min-h-[36px] px-3 text-[12px]"
            >
              Resume
            </Button>
          </div>
        </div>
      )}

      {/* Single Compact Summary Panel */}
      <section
        aria-label="Returns summary"
        className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-edge-subtle bg-edge-subtle sm:grid-cols-4"
      >
        <div className="bg-surface px-3.5 py-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
            Total Returns
          </p>
          <p className="ds-numeric mt-0.5 text-[19px] font-bold text-fg-primary">
            {summary.totalReturns}
          </p>
        </div>
        <div className="bg-surface px-3.5 py-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
            Return Value
          </p>
          <p className="ds-numeric mt-0.5 text-[19px] font-bold text-fg-brand">
            {formatINRPaise(summary.totalValuePaise)}
          </p>
        </div>
        <div className="bg-surface px-3.5 py-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
            Refunds
          </p>
          <p className="ds-numeric mt-0.5 text-[19px] font-bold text-fg-primary">
            {formatINRPaise(summary.refundsPaise)}
          </p>
        </div>
        <div className="bg-surface px-3.5 py-2.5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
            Pending
          </p>
          <p className="ds-numeric mt-0.5 text-[19px] font-bold text-warning-text">
            {summary.pendingCount}
          </p>
        </div>
      </section>

      {/* Search + Filter in One Row */}
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <SearchInput
            placeholder="Search return ref, invoice, customer..."
            value={query}
            onChange={setQuery}
            aria-label="Search sales returns"
          />
        </div>
        <button
          type="button"
          onClick={() => setFilterSheetOpen(true)}
          className="ds-focus-ring inline-flex min-h-touch shrink-0 items-center gap-1.5 rounded-lg border border-edge-default bg-surface px-3 text-[12px] font-semibold text-fg-primary hover:bg-surface-subtle"
        >
          <SlidersHorizontal size={15} />
          <span>
            {statusFilter === "all"
              ? "Filter"
              : statusFilter === "pending_resolution"
                ? "Pending"
                : "Resolved"}
          </span>
        </button>
      </div>

      {/* Mobile Compact Rows */}
      <section className="overflow-hidden rounded-xl border border-edge-subtle bg-surface md:hidden">
        {filtered.length === 0 ? (
          <p className="px-4 py-10 text-center text-[13px] text-fg-muted">
            No matching sales returns.
          </p>
        ) : (
          <ul className="divide-y divide-edge-subtle">
            {filtered.map((rec) => (
              <li
                key={rec.id}
                className="flex items-start justify-between gap-3 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="text-[14px] font-bold text-fg-primary">
                    {rec.returnRef}{" "}
                    <span className="font-normal text-fg-muted">
                      · {rec.invoiceNumber}
                    </span>
                  </p>
                  <p className="truncate text-[12px] text-fg-secondary">
                    {rec.customerName} · {rec.date}
                  </p>
                  <div className="mt-1">
                    <StatusBadge
                      variant={
                        rec.status === "resolved" ? "success" : "warning"
                      }
                    >
                      {rec.status === "resolved"
                        ? "Resolved"
                        : "Pending Resolution"}
                    </StatusBadge>
                  </div>
                </div>
                <span className="ds-numeric shrink-0 text-[14px] font-bold text-fg-primary">
                  {formatINRPaise(rec.amountPaise)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Desktop Table */}
      <section className="hidden overflow-hidden rounded-xl border border-edge-subtle bg-surface md:block">
        <table className="w-full text-[13px]">
          <thead>
            <tr className="border-b border-edge-default text-left text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
              <th className="px-4 py-2.5">Return Ref</th>
              <th className="px-3 py-2.5">Invoice</th>
              <th className="px-3 py-2.5">Customer</th>
              <th className="px-3 py-2.5">Date</th>
              <th className="px-3 py-2.5">Status</th>
              <th className="px-4 py-2.5 text-right">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-edge-subtle">
            {filtered.map((rec) => (
              <tr key={rec.id} className="hover:bg-surface-subtle/60">
                <td className="px-4 py-3 font-bold text-fg-primary">
                  {rec.returnRef}
                </td>
                <td className="ds-numeric px-3 py-3 text-fg-secondary">
                  {rec.invoiceNumber}
                </td>
                <td className="px-3 py-3 text-fg-primary">
                  {rec.customerName}
                </td>
                <td className="ds-numeric px-3 py-3 text-fg-secondary">
                  {rec.date}
                </td>
                <td className="px-3 py-3">
                  <StatusBadge
                    variant={rec.status === "resolved" ? "success" : "warning"}
                  >
                    {rec.status === "resolved"
                      ? "Resolved"
                      : "Pending Resolution"}
                  </StatusBadge>
                </td>
                <td className="ds-numeric px-4 py-3 text-right font-bold text-fg-primary">
                  {formatINRPaise(rec.amountPaise)}
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-10 text-center text-fg-muted"
                >
                  No matching sales returns.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>

      {/* Mobile Sticky CTA */}
      <div className="fixed inset-x-0 bottom-[var(--returns-bottom,0px)] z-30 border-t border-edge-subtle bg-surface/95 px-4 pt-2.5 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur sm:hidden">
        <Button
          type="button"
          variant="primary"
          leadingIcon={<Plus />}
          onClick={onNewReturn}
          className="min-h-touch w-full"
        >
          New Return
        </Button>
      </div>

      {/* Filter Bottom Sheet */}
      {filterSheetOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="presentation"
            onClick={() => setFilterSheetOpen(false)}
            className="fixed inset-0 z-50 flex items-end justify-center bg-[#142338]/45 sm:items-center sm:p-4"
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Filter returns"
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-t-2xl border border-edge-subtle bg-surface p-4 shadow-xl sm:rounded-2xl"
            >
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-[16px] font-bold text-fg-primary">
                  Filter by Status
                </h3>
                <button
                  type="button"
                  aria-label="Close filter"
                  onClick={() => setFilterSheetOpen(false)}
                  className="ds-focus-ring inline-flex h-touch w-touch items-center justify-center rounded-md text-fg-muted hover:bg-bg-subtle"
                >
                  <X size={20} />
                </button>
              </div>
              <div className="flex flex-col gap-2">
                {(
                  [
                    { id: "all", label: "All Returns" },
                    { id: "pending_resolution", label: "Pending Resolution" },
                    { id: "resolved", label: "Resolved" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={statusFilter === opt.id}
                    onClick={() => {
                      setStatusFilter(opt.id);
                      setFilterSheetOpen(false);
                    }}
                    className={[
                      "ds-focus-ring min-h-touch rounded-xl border px-3 text-left text-[13px] font-semibold",
                      statusFilter === opt.id
                        ? "border-brand-primary bg-brand-primary-soft text-fg-brand"
                        : "border-edge-default bg-surface text-fg-primary",
                    ].join(" ")}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
