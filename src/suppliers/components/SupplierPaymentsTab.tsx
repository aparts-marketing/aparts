import { useMemo, useState } from "react";
import { SearchInput, StatusBadge } from "../../design-system";
import type {
  DerivedPurchaseBill,
  SupplierPaymentRecord,
} from "../types/supplier";
import {
  formatSupplierAmount,
  formatSupplierDate,
} from "../utils/supplierFormatting";

export interface SupplierPaymentsTabProps {
  payments: readonly SupplierPaymentRecord[];
  derivedBillsById: ReadonlyMap<string, DerivedPurchaseBill>;
  amountsHidden: boolean;
  onSelectPayment: (payment: SupplierPaymentRecord) => void;
}

/**
 * Displays ONLY direct supplier payments.
 * External carrier payments are strictly excluded from this view.
 */
export function SupplierPaymentsTab({
  payments,
  derivedBillsById,
  amountsHidden,
  onSelectPayment,
}: SupplierPaymentsTabProps) {
  const [query, setQuery] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...payments]
      .filter((p) => {
        if (fromDate && p.paymentDate < fromDate) return false;
        if (toDate && p.paymentDate > toDate) return false;
        if (q) {
          const hitRef = p.reference.toLowerCase().includes(q);
          const hitMethod = p.method.toLowerCase().includes(q);
          const hitNotes = (p.notes ?? "").toLowerCase().includes(q);
          const hitBill = p.allocations.some((a) => {
            const bill = derivedBillsById.get(a.purchaseId);
            return bill?.bill.billRef.toLowerCase().includes(q);
          });
          if (!hitRef && !hitMethod && !hitNotes && !hitBill) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const cmp = b.paymentDate.localeCompare(a.paymentDate);
        if (cmp !== 0) return cmp;
        return b.id.localeCompare(a.id);
      });
  }, [derivedBillsById, fromDate, payments, query, toDate]);

  const hasFilters = query.trim() !== "" || fromDate !== "" || toDate !== "";

  const clearFilters = () => {
    setQuery("");
    setFromDate("");
    setToDate("");
  };

  if (payments.length === 0) {
    return (
      <div
        data-testid="supplier-payments-empty"
        className="rounded-xl border border-edge-subtle bg-surface px-4 py-10 text-center"
      >
        <p className="text-[15px] font-semibold text-fg-primary">
          No supplier payments yet
        </p>
        <p className="mt-1 text-[13px] text-fg-secondary">
          Direct payments made to this supplier will appear here.
        </p>
      </div>
    );
  }

  return (
    <div data-testid="supplier-payments-tab" className="flex flex-col gap-3">
      <div className="flex flex-col gap-2.5 rounded-xl border border-edge-subtle bg-surface p-3">
        <SearchInput
          placeholder="Search reference, method, or bill..."
          value={query}
          onChange={setQuery}
          aria-label="Search supplier payments"
          data-testid="payments-search-input"
        />

        <div className="grid grid-cols-2 gap-2">
          <label className="flex flex-col gap-1 text-[11px] font-medium text-fg-muted">
            <span>From Date</span>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="ds-focus-ring min-h-[40px] w-full rounded-md border border-edge-default bg-surface px-2.5 text-[13px] text-fg-primary"
            />
          </label>
          <label className="flex flex-col gap-1 text-[11px] font-medium text-fg-muted">
            <span>To Date</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="ds-focus-ring min-h-[40px] w-full rounded-md border border-edge-default bg-surface px-2.5 text-[13px] text-fg-primary"
            />
          </label>
        </div>

        {hasFilters && (
          <div className="flex items-center justify-between gap-2 text-[12px]">
            <span className="text-fg-secondary">
              Showing {filtered.length} of {payments.length} payments
            </span>
            <button
              type="button"
              onClick={clearFilters}
              className="ds-focus-ring rounded px-1.5 py-1 font-semibold text-fg-brand hover:underline"
            >
              Clear Filters
            </button>
          </div>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-edge-subtle bg-surface px-4 py-8 text-center">
          <p className="text-[14px] font-semibold text-fg-primary">
            No matching payments
          </p>
          <button
            type="button"
            onClick={clearFilters}
            className="ds-focus-ring mt-2 inline-flex min-h-touch items-center rounded-md px-3 text-[13px] font-semibold text-fg-brand hover:underline"
          >
            Clear Filters
          </button>
        </div>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {filtered.map((payment) => {
            const allocatedTotal = payment.allocations.reduce(
              (sum, a) => sum + a.amountPaise,
              0,
            );
            const advancePaise = Math.max(
              0,
              payment.amountPaise - allocatedTotal,
            );
            const billLabels = payment.allocations.map((a) => {
              const b = derivedBillsById.get(a.purchaseId);
              return `#${b?.bill.billRef ?? a.purchaseId}`;
            });
            return (
              <li key={payment.id}>
                <button
                  type="button"
                  data-testid={`payment-card-${payment.id}`}
                  onClick={() => onSelectPayment(payment)}
                  className="ds-focus-ring flex w-full flex-col gap-2 rounded-xl border border-edge-subtle bg-surface p-3.5 text-left transition-colors hover:border-edge-default"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusBadge variant="info">
                          {payment.method}
                        </StatusBadge>
                        <span className="ds-numeric text-[13px] font-semibold text-fg-primary">
                          {payment.reference}
                        </span>
                      </div>
                      <p className="mt-1 text-[12px] text-fg-secondary">
                        {formatSupplierDate(payment.paymentDate)}
                        {payment.paymentTime
                          ? ` at ${payment.paymentTime}`
                          : ""}
                      </p>
                    </div>
                    <span className="ds-numeric shrink-0 text-[15px] font-bold text-success-text">
                      {formatSupplierAmount(payment.amountPaise, amountsHidden)}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-edge-subtle pt-2 text-[12px] text-fg-secondary">
                    {billLabels.length > 0 && (
                      <span>
                        Allocated to: {billLabels.join(", ")}
                        {billLabels.length > 1 ? " (split)" : ""}
                      </span>
                    )}
                    {advancePaise > 0 && (
                      <span className="font-semibold text-info-text">
                        · Advance credit:{" "}
                        {formatSupplierAmount(advancePaise, amountsHidden)}
                      </span>
                    )}
                  </div>

                  {payment.notes && (
                    <p className="line-clamp-2 text-[12px] text-fg-muted">
                      {payment.notes}
                    </p>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
