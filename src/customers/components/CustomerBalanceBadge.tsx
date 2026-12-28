import type { CustomerFinancialSummary } from "../types/customerTypes";
import {
  formatCustomerRupees,
  MASKED_CUSTOMER_AMOUNT,
} from "../utils/customerFormatters";

export interface CustomerBalanceBadgeProps {
  financial: CustomerFinancialSummary;
  hideAmounts?: boolean;
  compact?: boolean;
}

/**
 * Owner-only balance status indicator distinguishing:
 * - Amount Due (amber/warning emphasis)
 * - Fully Settled (green/success)
 * - No Transactions (neutral)
 *
 * Caller MUST omit this component entirely for employee ("admin") users.
 */
export function CustomerBalanceBadge({
  financial,
  hideAmounts = false,
  compact = false,
}: CustomerBalanceBadgeProps) {
  if (financial.balanceStatus === "outstanding") {
    const amountText = hideAmounts
      ? MASKED_CUSTOMER_AMOUNT
      : formatCustomerRupees(financial.outstandingPaise);

    return (
      <span
        data-testid="customer-balance-due"
        className={[
          "ds-numeric inline-flex items-center gap-1 rounded-full border border-warning-border bg-warning-soft font-semibold text-warning-text whitespace-nowrap",
          compact ? "px-2 py-0.5 text-[12px]" : "px-2.5 py-1 text-[12px]",
        ].join(" ")}
      >
        <span>{compact ? amountText : `Due: ${amountText}`}</span>
      </span>
    );
  }

  if (financial.balanceStatus === "credit_review") {
    return (
      <span className="text-xs font-semibold text-warning-text">
        Credit Review
      </span>
    );
  }

  if (financial.balanceStatus === "settled") {
    return (
      <span
        data-testid="customer-balance-settled"
        className={[
          "inline-flex items-center rounded-full border border-success-border bg-success-soft font-semibold text-success-text whitespace-nowrap",
          compact ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-[12px]",
        ].join(" ")}
      >
        Fully Settled
      </span>
    );
  }

  return (
    <span
      data-testid="customer-balance-none"
      className={[
        "inline-flex items-center rounded-full border border-neutral-border bg-neutral-soft font-medium text-neutral-text whitespace-nowrap",
        compact ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-[12px]",
      ].join(" ")}
    >
      No Transactions
    </span>
  );
}
