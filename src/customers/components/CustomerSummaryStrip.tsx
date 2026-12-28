import type {
  CustomerSummaryMetrics,
  CustomerUserRole,
} from "../types/customerTypes";
import {
  formatCustomerRupees,
  MASKED_CUSTOMER_AMOUNT,
} from "../utils/customerFormatters";

export interface CustomerSummaryStripProps {
  summary: CustomerSummaryMetrics;
  role: CustomerUserRole;
  hideAmounts?: boolean;
}

/**
 * Compact directory summary strip.
 * Financial receivable counts & totals render strictly for owners only.
 */
export function CustomerSummaryStrip({
  summary,
  role,
  hideAmounts = false,
}: CustomerSummaryStripProps) {
  const isOwner = role === "owner";

  return (
    <div
      data-testid="customer-summary-strip"
      className={[
        "grid gap-2",
        isOwner ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-3",
      ].join(" ")}
    >
      <div className="flex flex-col rounded-lg border border-edge-subtle bg-surface px-3 py-2.5">
        <span className="text-[11px] font-medium leading-4 text-fg-muted">
          Total Customers
        </span>
        <span
          data-testid="summary-total-customers"
          className="ds-numeric text-[18px] font-bold leading-6 text-fg-primary"
        >
          {summary.totalCustomers}
        </span>
      </div>

      <div className="flex flex-col rounded-lg border border-edge-subtle bg-surface px-3 py-2.5">
        <span className="text-[11px] font-medium leading-4 text-fg-muted">
          Wholesale
        </span>
        <span
          data-testid="summary-wholesale-customers"
          className="ds-numeric text-[18px] font-bold leading-6 text-info-text"
        >
          {summary.wholesaleCustomers}
        </span>
      </div>

      <div className="flex flex-col rounded-lg border border-edge-subtle bg-surface px-3 py-2.5">
        <span className="text-[11px] font-medium leading-4 text-fg-muted">
          Retail
        </span>
        <span
          data-testid="summary-retail-customers"
          className="ds-numeric text-[18px] font-bold leading-6 text-fg-primary"
        >
          {summary.retailCustomers}
        </span>
      </div>

      {isOwner && summary.customersWithOutstanding !== null && (
        <div
          data-testid="summary-outstanding-card"
          className="flex flex-col rounded-lg border border-warning-border bg-warning-soft/60 px-3 py-2.5"
        >
          <span className="truncate text-[11px] font-medium leading-4 text-warning-text">
            With Dues
          </span>
          <div className="flex items-baseline justify-between gap-1.5">
            <span
              data-testid="summary-outstanding-count"
              className="ds-numeric text-[18px] font-bold leading-6 text-warning-text"
            >
              {summary.customersWithOutstanding}
            </span>
            {summary.totalOutstandingPaise !== null && (
              <span
                data-testid="summary-outstanding-total"
                className="ds-numeric truncate text-[12px] font-semibold text-warning-text"
              >
                {hideAmounts
                  ? MASKED_CUSTOMER_AMOUNT
                  : formatCustomerRupees(summary.totalOutstandingPaise)}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
