import { AlertTriangle, Banknote, ChevronRight } from "lucide-react";
import { Button } from "../../../design-system";
import type { CustomerDetailsFinancials } from "../../types/customerLedgerTypes";
import {
  formatCustomerDate,
  formatCustomerRupees,
  MASKED_CUSTOMER_AMOUNT,
} from "../../utils/customerFormatters";

export interface CustomerFinancialSummaryCardProps {
  financials: CustomerDetailsFinancials;
  hideAmounts?: boolean;
  onOpenOutstandingBreakdown: () => void;
  onReceivePayment?: () => void;
}

/**
 * Compact owner-only financial summary card.
 * Outstanding Balance is the most prominent metric and opens the oldest-first
 * unsettled debt breakdown. Opening dues remain strictly separated from Sales.
 */
export function CustomerFinancialSummaryCard({
  financials,
  hideAmounts = false,
  onOpenOutstandingBreakdown,
  onReceivePayment,
}: CustomerFinancialSummaryCardProps) {
  const money = (paise: number) =>
    hideAmounts ? MASKED_CUSTOMER_AMOUNT : formatCustomerRupees(paise);

  const hasDue = financials.outstandingPaise > 0;
  const isCreditReview = financials.needsCreditReview;

  return (
    <section
      data-testid="details-financial-summary"
      className="flex flex-col gap-3 rounded-xl border border-edge-subtle bg-surface p-3.5 shadow-xs sm:p-4"
    >
      {/* Primary Prominent Metric: Outstanding Balance */}
      <button
        type="button"
        data-testid="open-outstanding-breakdown"
        onClick={onOpenOutstandingBreakdown}
        className={[
          "ds-focus-ring flex w-full items-center justify-between gap-3 rounded-lg border p-3 text-left transition-colors duration-100",
          isCreditReview
            ? "border-error-border bg-error-soft/75 hover:bg-error-soft"
            : hasDue
              ? "border-warning-border bg-warning-soft/75 hover:bg-warning-soft"
              : "border-success-border bg-success-soft/70 hover:bg-success-soft",
        ].join(" ")}
      >
        <div className="min-w-0">
          <span
            className={[
              "text-[12px] font-semibold leading-4",
              isCreditReview
                ? "text-error-text"
                : hasDue
                  ? "text-warning-text"
                  : "text-success-text",
            ].join(" ")}
          >
            Outstanding Balance
          </span>
          <div className="mt-0.5 flex flex-wrap items-center gap-2">
            <span
              data-testid="summary-outstanding-amount"
              className={[
                "ds-numeric text-[24px] font-bold leading-7 tracking-[-0.02em]",
                isCreditReview
                  ? "text-error-text"
                  : hasDue
                    ? "text-warning-text"
                    : "text-success-text",
              ].join(" ")}
            >
              {money(financials.outstandingPaise)}
            </span>
            {isCreditReview ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-surface/80 px-2 py-0.5 text-[11px] font-semibold text-error-text">
                <AlertTriangle size={12} aria-hidden="true" />
                <span>Review credit</span>
              </span>
            ) : hasDue ? (
              <span className="rounded-full bg-surface/80 px-2 py-0.5 text-[11px] font-semibold text-warning-text">
                Amount Due
              </span>
            ) : financials.hasPostedTransactions ? (
              <span className="rounded-full bg-surface/80 px-2 py-0.5 text-[11px] font-semibold text-success-text">
                Fully Settled
              </span>
            ) : (
              <span className="rounded-full bg-surface/80 px-2 py-0.5 text-[11px] font-medium text-neutral-text">
                No Transactions
              </span>
            )}
          </div>
        </div>

        <span className="inline-flex shrink-0 items-center gap-0.5 text-[12px] font-semibold text-fg-secondary">
          <span className="hidden sm:inline">Breakdown</span>
          <ChevronRight size={18} strokeWidth={2} aria-hidden="true" />
        </span>
      </button>

      {/* Secondary Reconciled Totals (Opening Dues strictly separate from Total Sales) */}
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-[13px] sm:grid-cols-3">
        <div>
          <dt className="text-[11px] font-medium text-fg-muted">
            Opening Dues
          </dt>
          <dd
            data-testid="summary-opening-dues"
            className="ds-numeric font-semibold text-fg-primary"
          >
            {money(financials.openingDuesPaise)}
          </dd>
        </div>
        <div>
          <dt className="text-[11px] font-medium text-fg-muted">Total Sales</dt>
          <dd
            data-testid="summary-total-sales"
            className="ds-numeric font-semibold text-fg-primary"
          >
            {money(financials.totalSalesPaise)}
          </dd>
        </div>
        <div>
          <dt className="text-[11px] font-medium text-fg-muted">
            Total Received
          </dt>
          <dd
            data-testid="summary-total-received"
            className="ds-numeric font-semibold text-success-text"
          >
            {money(financials.totalReceivedPaise)}
          </dd>
        </div>
        <div>
          <dt className="text-[11px] font-medium text-fg-muted">
            Last Purchase Date
          </dt>
          <dd className="ds-numeric font-medium text-fg-primary">
            {formatCustomerDate(financials.lastPurchaseAt)}
          </dd>
        </div>
        <div>
          <dt className="text-[11px] font-medium text-fg-muted">
            Last Payment Date
          </dt>
          <dd className="ds-numeric font-medium text-fg-primary">
            {formatCustomerDate(financials.lastPaymentAt)}
          </dd>
        </div>
        <div>
          <dt className="text-[11px] font-medium text-fg-muted">
            Outstanding Bills
          </dt>
          <dd
            data-testid="summary-outstanding-bills-count"
            className="ds-numeric font-semibold text-fg-primary"
          >
            {financials.outstandingBillCount}
          </dd>
        </div>
      </dl>

      {hasDue && onReceivePayment && (
        <Button
          variant="primary"
          fullWidth
          data-testid="details-receive-payment"
          leadingIcon={<Banknote aria-hidden="true" />}
          onClick={onReceivePayment}
        >
          Receive Payment
        </Button>
      )}
    </section>
  );
}
