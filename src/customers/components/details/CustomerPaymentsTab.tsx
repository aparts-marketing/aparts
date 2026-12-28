import { useMemo, useState } from "react";
import { SearchInput } from "../../../design-system";
import type {
  CustomerReceiptRecord,
  ReceiptPaymentMethod,
} from "../../types/customerLedgerTypes";
import {
  formatCustomerDate,
  formatCustomerRupees,
  MASKED_CUSTOMER_AMOUNT,
} from "../../utils/customerFormatters";
import { ReceiptDetailsSheet } from "../payments/ReceiptDetailsSheet";

export interface CustomerPaymentsTabProps {
  receipts: readonly CustomerReceiptRecord[];
  selectedReceipt: CustomerReceiptRecord | null;
  fallbackCustomer?: {
    displayName: string;
    reference: string;
    phone: string;
    location: string;
  };
  hideAmounts?: boolean;
  onSelectReceipt: (receipt: CustomerReceiptRecord) => void;
  onCloseReceipt: () => void;
  onOpenLinkedBill?: (billId: string) => void;
}

type PaymentMethodFilter = "all" | ReceiptPaymentMethod;
type PaymentSortOrder = "latest" | "oldest";

/**
 * Read-only Payment History tab with search, Cash/UPI filter, date range,
 * sorting, allocation count, and full Receipt Details sheet.
 * Each receipt is counted ONCE even when split across multiple bills / opening dues.
 */
export function CustomerPaymentsTab({
  receipts,
  selectedReceipt,
  fallbackCustomer,
  hideAmounts = false,
  onSelectReceipt,
  onCloseReceipt,
  onOpenLinkedBill,
}: CustomerPaymentsTabProps) {
  const [query, setQuery] = useState("");
  const [methodFilter, setMethodFilter] = useState<PaymentMethodFilter>("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [sortOrder, setSortOrder] = useState<PaymentSortOrder>("latest");

  const money = (paise: number) =>
    hideAmounts ? MASKED_CUSTOMER_AMOUNT : formatCustomerRupees(paise);

  const filteredReceipts = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = receipts.filter((rcp) => {
      if (methodFilter !== "all" && rcp.method !== methodFilter) return false;
      const dateKey = rcp.receivedAt.slice(0, 10);
      if (fromDate && dateKey < fromDate) return false;
      if (toDate && dateKey > toDate) return false;
      if (q) {
        const refMatch = rcp.reference.toLowerCase().includes(q);
        const txMatch = (rcp.transactionReference ?? "")
          .toLowerCase()
          .includes(q);
        if (!refMatch && !txMatch) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      const timeA = Date.parse(a.receivedAt) || 0;
      const timeB = Date.parse(b.receivedAt) || 0;
      if (timeA !== timeB) {
        return sortOrder === "latest" ? timeB - timeA : timeA - timeB;
      }
      return sortOrder === "latest"
        ? b.reference.localeCompare(a.reference)
        : a.reference.localeCompare(b.reference);
    });
    return list;
  }, [receipts, query, methodFilter, fromDate, toDate, sortOrder]);

  const hasActiveFilters =
    query.trim().length > 0 ||
    methodFilter !== "all" ||
    Boolean(fromDate) ||
    Boolean(toDate);

  return (
    <div data-testid="customer-payments-tab" className="flex flex-col gap-3">
      {/* Search & Filter Controls */}
      <div className="flex flex-col gap-2 rounded-lg border border-edge-subtle bg-surface p-3">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Search receipt or transaction ref"
          aria-label="Search payments"
          data-testid="payments-search-input"
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {(["all", "Cash", "UPI"] as const).map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={methodFilter === m}
                data-testid={`payments-filter-${m.toLowerCase()}`}
                onClick={() => setMethodFilter(m)}
                className={[
                  "ds-focus-ring inline-flex min-h-[38px] items-center rounded-full border px-3 text-[12px] font-semibold transition-colors",
                  methodFilter === m
                    ? "border-brand-primary bg-brand-primary text-fg-inverse"
                    : "border-edge-default bg-surface text-fg-secondary hover:bg-surface-subtle",
                ].join(" ")}
              >
                {m === "all" ? "All" : m}
              </button>
            ))}
          </div>

          <select
            aria-label="Sort payments"
            data-testid="payments-sort-select"
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value as PaymentSortOrder)}
            className="min-h-[38px] rounded-md border border-edge-default bg-surface px-2.5 text-[12px] font-medium text-fg-primary"
          >
            <option value="latest">Latest First</option>
            <option value="oldest">Oldest First</option>
          </select>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <label className="flex flex-col gap-0.5 text-[11px] font-medium text-fg-muted">
            From Date
            <input
              type="date"
              data-testid="payments-from-date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="min-h-touch rounded-md border border-edge-default bg-surface px-2.5 text-[13px] text-fg-primary"
            />
          </label>
          <label className="flex flex-col gap-0.5 text-[11px] font-medium text-fg-muted">
            To Date
            <input
              type="date"
              data-testid="payments-to-date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="min-h-touch rounded-md border border-edge-default bg-surface px-2.5 text-[13px] text-fg-primary"
            />
          </label>
        </div>

        {hasActiveFilters && (
          <div className="flex items-center justify-between text-[12px] text-fg-muted">
            <span className="ds-numeric">
              Showing {filteredReceipts.length} of {receipts.length}{" "}
              {receipts.length === 1 ? "receipt" : "receipts"}
            </span>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setMethodFilter("all");
                setFromDate("");
                setToDate("");
              }}
              className="ds-focus-ring rounded px-1.5 py-1 font-semibold text-fg-brand hover:bg-brand-primary-soft/60"
            >
              Clear filters
            </button>
          </div>
        )}
      </div>

      {/* Receipts List */}
      {receipts.length === 0 ? (
        <p className="rounded-lg border border-dashed border-edge-default bg-surface-subtle px-4 py-8 text-center text-[13px] text-fg-secondary">
          No payments received yet.
        </p>
      ) : filteredReceipts.length === 0 ? (
        <p className="rounded-lg border border-dashed border-edge-default bg-surface-subtle px-4 py-8 text-center text-[13px] text-fg-secondary">
          No receipts match your filters.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {filteredReceipts.map((rcp) => {
            const allocCount = rcp.allocations.length;
            return (
              <li key={rcp.id}>
                <button
                  type="button"
                  data-testid={`receipt-row-${rcp.reference}`}
                  onClick={() => onSelectReceipt(rcp)}
                  className="ds-focus-ring flex w-full flex-col gap-1.5 rounded-lg border border-edge-subtle bg-surface p-3 text-left transition-colors hover:border-edge-default"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="ds-numeric text-[14px] font-bold text-fg-primary">
                        {rcp.reference}
                      </p>
                      <p className="ds-numeric text-[12px] text-fg-muted">
                        {formatCustomerDate(rcp.receivedAt)} · {rcp.method}
                        {rcp.transactionReference
                          ? ` · ${rcp.transactionReference}`
                          : ""}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <span className="ds-numeric text-[14px] font-bold text-success-text">
                        {money(rcp.amountPaise)}
                      </span>
                      <p className="ds-numeric text-[11px] text-fg-muted">
                        {allocCount}{" "}
                        {allocCount === 1 ? "allocation" : "allocations"}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5 text-[11px]">
                    {rcp.allocations.map((a, idx) => (
                      <span
                        key={`${rcp.id}-${a.targetId}-${idx}`}
                        className="rounded-full border border-edge-subtle bg-surface-subtle px-2 py-0.5 font-medium text-fg-secondary"
                      >
                        {a.targetType === "opening_balance"
                          ? `Opening ${a.targetReference}`
                          : a.targetReference}
                        : {money(a.amountPaise)}
                      </span>
                    ))}
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {/* Full Read-Only Receipt Details Modal */}
      <ReceiptDetailsSheet
        receipt={selectedReceipt}
        fallbackCustomer={fallbackCustomer}
        open={Boolean(selectedReceipt)}
        hideAmounts={hideAmounts}
        onClose={onCloseReceipt}
        onOpenLinkedBill={onOpenLinkedBill}
      />
    </div>
  );
}
