import { useMemo, useState } from "react";
import { SearchInput } from "../../../design-system";
import type {
  BillMode,
  BillPaymentStatus,
  CustomerBillRecord,
  CustomerBillView,
} from "../../types/customerLedgerTypes";
import {
  formatCustomerDate,
  formatCustomerRupees,
  MASKED_CUSTOMER_AMOUNT,
} from "../../utils/customerFormatters";

export interface CustomerBillsTabProps {
  bills: readonly CustomerBillView[];
  historicalReferenceBills: readonly CustomerBillRecord[];
  hideAmounts?: boolean;
  onSelectBill: (bill: CustomerBillView) => void;
}

const STATUS_BADGE: Record<
  BillPaymentStatus,
  { label: string; className: string }
> = {
  paid: {
    label: "Paid",
    className: "border-success-border bg-success-soft text-success-text",
  },
  partially_paid: {
    label: "Partially Paid",
    className: "border-warning-border bg-warning-soft text-warning-text",
  },
  unpaid: {
    label: "Unpaid",
    className: "border-error-border bg-error-soft text-error-text",
  },
  cancelled: {
    label: "Cancelled",
    className: "border-neutral-border bg-neutral-soft text-neutral-text",
  },
};

export function CustomerBillsTab({
  bills,
  historicalReferenceBills,
  hideAmounts = false,
  onSelectBill,
}: CustomerBillsTabProps) {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | BillPaymentStatus>(
    "all",
  );
  const [modeFilter, setModeFilter] = useState<"all" | BillMode>("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [sortOrder, setSortOrder] = useState<"latest" | "oldest">("latest");

  const money = (paise: number) =>
    hideAmounts ? MASKED_CUSTOMER_AMOUNT : formatCustomerRupees(paise);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = bills.filter((b) => {
      if (statusFilter !== "all" && b.paymentStatus !== statusFilter) {
        return false;
      }
      if (modeFilter !== "all" && b.mode !== modeFilter) {
        return false;
      }
      const key = b.soldAt.slice(0, 10);
      if (fromDate && key < fromDate) return false;
      if (toDate && key > toDate) return false;
      if (q) {
        const hitBill = b.billNumber.toLowerCase().includes(q);
        const hitProduct = b.lines.some(
          (l) =>
            l.productName.toLowerCase().includes(q) ||
            l.sku.toLowerCase().includes(q),
        );
        if (!hitBill && !hitProduct) return false;
      }
      return true;
    });

    return list.sort((a, b) =>
      sortOrder === "latest"
        ? Date.parse(b.soldAt) - Date.parse(a.soldAt)
        : Date.parse(a.soldAt) - Date.parse(b.soldAt),
    );
  }, [bills, query, statusFilter, modeFilter, fromDate, toDate, sortOrder]);

  return (
    <div data-testid="customer-bills-tab" className="flex flex-col gap-3">
      <div className="flex flex-col gap-2 rounded-lg border border-edge-subtle bg-surface p-3">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Search bill number or product"
        />

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <select
            aria-label="Filter by payment status"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as "all" | BillPaymentStatus)
            }
            className="min-h-touch rounded-md border border-edge-default bg-surface px-2.5 text-[13px] text-fg-primary"
          >
            <option value="all">All Statuses</option>
            <option value="paid">Paid</option>
            <option value="partially_paid">Partially Paid</option>
            <option value="unpaid">Unpaid</option>
            <option value="cancelled">Cancelled</option>
          </select>

          <select
            aria-label="Filter by billing mode"
            value={modeFilter}
            onChange={(e) => setModeFilter(e.target.value as "all" | BillMode)}
            className="min-h-touch rounded-md border border-edge-default bg-surface px-2.5 text-[13px] text-fg-primary"
          >
            <option value="all">All Modes</option>
            <option value="wholesale">Wholesale</option>
            <option value="retail">Retail</option>
          </select>

          <select
            aria-label="Sort bills"
            value={sortOrder}
            onChange={(e) =>
              setSortOrder(e.target.value as "latest" | "oldest")
            }
            className="min-h-touch rounded-md border border-edge-default bg-surface px-2.5 text-[13px] text-fg-primary"
          >
            <option value="latest">Latest First</option>
            <option value="oldest">Oldest First</option>
          </select>

          <button
            type="button"
            onClick={() => {
              setQuery("");
              setStatusFilter("all");
              setModeFilter("all");
              setFromDate("");
              setToDate("");
              setSortOrder("latest");
            }}
            className="ds-focus-ring min-h-touch rounded-md border border-edge-default bg-surface-subtle px-2.5 text-[13px] font-semibold text-fg-secondary hover:bg-bg-subtle"
          >
            Reset
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <label className="flex flex-col gap-0.5 text-[11px] font-medium text-fg-muted">
            From Date
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="min-h-touch rounded-md border border-edge-default bg-surface px-2.5 text-[13px] text-fg-primary"
            />
          </label>
          <label className="flex flex-col gap-0.5 text-[11px] font-medium text-fg-muted">
            To Date
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="min-h-touch rounded-md border border-edge-default bg-surface px-2.5 text-[13px] text-fg-primary"
            />
          </label>
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="rounded-lg border border-dashed border-edge-default bg-surface-subtle px-4 py-8 text-center text-[13px] text-fg-secondary">
          No matching bills found.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {filtered.map((b) => {
            const badge = STATUS_BADGE[b.paymentStatus];
            return (
              <li key={b.id}>
                <button
                  type="button"
                  data-testid={`bill-row-${b.billNumber}`}
                  onClick={() => onSelectBill(b)}
                  className="ds-focus-ring flex w-full flex-col gap-2 rounded-lg border border-edge-subtle bg-surface p-3 text-left transition-colors hover:border-edge-default"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="ds-numeric text-[14px] font-bold text-fg-primary">
                        {b.billNumber}
                      </p>
                      <p className="ds-numeric text-[12px] text-fg-muted">
                        {formatCustomerDate(b.soldAt)} ·{" "}
                        {b.mode === "wholesale" ? "Wholesale" : "Retail"} ·{" "}
                        {b.itemCount} items ({b.totalQuantity} pcs)
                      </p>
                    </div>
                    <span
                      className={[
                        "shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-semibold",
                        badge.className,
                      ].join(" ")}
                    >
                      {badge.label}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 border-t border-edge-subtle pt-2 text-[12px]">
                    <div>
                      <span className="text-fg-muted">Net Amount</span>
                      <p className="ds-numeric font-semibold text-fg-primary">
                        {money(b.netAmountPaise)}
                      </p>
                    </div>
                    <div>
                      <span className="text-fg-muted">Received</span>
                      <p className="ds-numeric font-semibold text-success-text">
                        {money(b.amountReceivedPaise)}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="text-fg-muted">Balance</span>
                      <p
                        className={[
                          "ds-numeric font-bold",
                          b.remainingBalancePaise > 0
                            ? "text-warning-text"
                            : "text-fg-secondary",
                        ].join(" ")}
                      >
                        {money(b.remainingBalancePaise)}
                      </p>
                    </div>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {/* Pre-migration Historical Reference-Only Bills (never counted in balance) */}
      {historicalReferenceBills.length > 0 && (
        <section
          data-testid="historical-reference-bills-section"
          className="rounded-lg border border-dashed border-edge-default bg-surface-subtle p-3"
        >
          <p className="text-[12px] font-semibold text-fg-secondary">
            Historical Reference Bills (Not Counted in Balance)
          </p>
          <p className="mt-0.5 text-[11px] text-fg-muted">
            Already included inside the posted Opening Balance.
          </p>
          <ul className="mt-2 flex flex-col gap-1.5">
            {historicalReferenceBills.map((hb) => (
              <li
                key={hb.id}
                className="flex items-center justify-between gap-2 rounded-md border border-edge-subtle bg-surface px-3 py-2 text-[12px]"
              >
                <div>
                  <span className="ds-numeric font-semibold text-fg-primary">
                    {hb.billNumber}
                  </span>
                  <span className="ml-1.5 text-fg-muted">
                    {formatCustomerDate(hb.soldAt)} · Reference Only
                  </span>
                </div>
                <span className="ds-numeric font-medium text-fg-secondary">
                  {money(hb.netAmountPaise)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
