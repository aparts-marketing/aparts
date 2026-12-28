import { Calendar, ChevronRight, SlidersHorizontal, X } from "lucide-react";
import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { SearchInput, StatusBadge } from "../../design-system";
import { formatINRPaise } from "../../home/CurrencyFormatter";
import {
  getRemainingReturnableQty,
  searchEligibleInvoices,
} from "../returnLogic";
import type { ReturnableInvoice } from "../types";

export interface InvoiceSelectorStepProps {
  invoices: readonly ReturnableInvoice[];
  onSelectInvoice: (invoice: ReturnableInvoice) => void;
}

export function InvoiceSelectorStep({
  invoices,
  onSelectInvoice,
}: InvoiceSelectorStepProps) {
  const [query, setQuery] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [filterOpen, setFilterOpen] = useState(false);

  const eligible = useMemo(
    () => searchEligibleInvoices(invoices, query, fromDate, toDate),
    [fromDate, invoices, query, toDate],
  );

  const excludedCount = useMemo(
    () =>
      invoices.filter(
        (i) =>
          i.status === "cancelled" ||
          i.lines.every((l) => getRemainingReturnableQty(l) === 0),
      ).length,
    [invoices],
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <SearchInput
            placeholder="Invoice #, customer, phone, product, SKU..."
            value={query}
            onChange={setQuery}
            aria-label="Search eligible invoices"
          />
        </div>
        <button
          type="button"
          onClick={() => setFilterOpen(true)}
          className="ds-focus-ring inline-flex min-h-touch shrink-0 items-center gap-1.5 rounded-lg border border-edge-default bg-surface px-3 text-[12px] font-semibold text-fg-primary hover:bg-surface-subtle"
        >
          <SlidersHorizontal size={15} />
          <span>Dates</span>
        </button>
      </div>

      <p className="text-[12px] text-fg-secondary">
        Showing {eligible.length} eligible{" "}
        {eligible.length === 1 ? "invoice" : "invoices"}
        {excludedCount > 0
          ? ` (${excludedCount} cancelled / fully returned hidden)`
          : ""}
      </p>

      <div className="flex flex-col gap-2">
        {eligible.map((inv) => {
          const remainingUnits = inv.lines.reduce(
            (sum, l) => sum + getRemainingReturnableQty(l),
            0,
          );
          const hasPrevReturn = inv.lines.some(
            (l) => l.previouslyReturnedQty > 0,
          );
          return (
            <button
              key={inv.id}
              type="button"
              data-testid={`select-invoice-${inv.invoiceNumber}`}
              onClick={() => onSelectInvoice(inv)}
              className="ds-focus-ring flex w-full items-center justify-between gap-3 rounded-xl border border-edge-subtle bg-surface p-3.5 text-left transition-colors hover:border-brand-primary/40 hover:bg-surface-subtle"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="ds-numeric text-[14px] font-bold text-fg-primary">
                    {inv.invoiceNumber}
                  </span>
                  <StatusBadge variant="info">
                    {inv.paymentMethod.toUpperCase()}
                  </StatusBadge>
                  {hasPrevReturn && (
                    <StatusBadge variant="warning">Partial Return</StatusBadge>
                  )}
                </div>
                <p className="mt-0.5 truncate text-[13px] font-medium text-fg-secondary">
                  {inv.customerName}
                  {inv.customerPhone ? ` · ${inv.customerPhone}` : ""}
                </p>
                <p className="text-[11px] text-fg-muted">
                  {inv.date} · {inv.lines.length}{" "}
                  {inv.lines.length === 1 ? "item" : "items"} · {remainingUnits}{" "}
                  returnable pcs
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5 text-right">
                <div>
                  <p className="ds-numeric text-[14px] font-bold text-fg-brand">
                    {formatINRPaise(inv.grandTotalPaise)}
                  </p>
                  {inv.invoiceOutstandingPaise > 0 && (
                    <p className="ds-numeric text-[11px] font-semibold text-warning-text">
                      Due {formatINRPaise(inv.invoiceOutstandingPaise)}
                    </p>
                  )}
                </div>
                <ChevronRight size={18} className="text-fg-muted" />
              </div>
            </button>
          );
        })}

        {eligible.length === 0 && (
          <div className="rounded-xl border border-edge-subtle bg-surface px-4 py-10 text-center">
            <p className="text-[14px] font-semibold text-fg-primary">
              No eligible invoices found
            </p>
            <p className="mt-1 text-[12px] text-fg-secondary">
              Cancelled and fully returned invoices cannot be selected.
            </p>
          </div>
        )}
      </div>

      {/* Date Range Bottom Sheet */}
      {filterOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="presentation"
            onClick={() => setFilterOpen(false)}
            className="fixed inset-0 z-50 flex items-end justify-center bg-[#142338]/45 sm:items-center sm:p-4"
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Filter invoices by date"
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-t-2xl border border-edge-subtle bg-surface p-4 shadow-xl sm:rounded-2xl"
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-[15px] font-bold text-fg-primary">
                  <Calendar size={17} className="text-fg-brand" />
                  Filter by Date
                </span>
                <button
                  type="button"
                  aria-label="Close date filter"
                  onClick={() => setFilterOpen(false)}
                  className="ds-focus-ring inline-flex h-touch w-touch items-center justify-center rounded-md text-fg-muted hover:bg-bg-subtle"
                >
                  <X size={20} />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <label className="flex flex-col gap-1 text-[12px] font-medium text-fg-secondary">
                  From
                  <input
                    type="date"
                    value={fromDate}
                    onChange={(e) => setFromDate(e.target.value)}
                    className="ds-focus-ring min-h-touch rounded-lg border border-edge-default bg-surface px-2.5 text-[13px] text-fg-primary"
                  />
                </label>
                <label className="flex flex-col gap-1 text-[12px] font-medium text-fg-secondary">
                  To
                  <input
                    type="date"
                    value={toDate}
                    onChange={(e) => setToDate(e.target.value)}
                    className="ds-focus-ring min-h-touch rounded-lg border border-edge-default bg-surface px-2.5 text-[13px] text-fg-primary"
                  />
                </label>
              </div>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setFromDate("");
                    setToDate("");
                  }}
                  className="ds-focus-ring min-h-touch flex-1 rounded-lg border border-edge-default text-[13px] font-semibold text-fg-secondary"
                >
                  Clear
                </button>
                <button
                  type="button"
                  onClick={() => setFilterOpen(false)}
                  className="ds-focus-ring min-h-touch flex-1 rounded-lg bg-brand-primary text-[13px] font-semibold text-fg-on-brand"
                >
                  Apply
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
