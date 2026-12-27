import { ReceiptText } from "lucide-react";
import { AmountDisplay } from "./AmountDisplay";
import { PaymentBreakdown } from "./PaymentBreakdown";
import type { TodaySalesSummaryData } from "./salesSummary";

export interface SalesSummaryCardProps {
  summary: TodaySalesSummaryData;
  /** Masks all financial amounts while keeping the bill count visible. */
  amountsHidden?: boolean;
}

/**
 * Clean, compact white financial summary card presenting today's Total Sales,
 * completed Bill count badge, divider, and Cash / UPI / Credit breakdown.
 */
export function SalesSummaryCard({
  summary,
  amountsHidden = false,
}: SalesSummaryCardProps) {
  const billLabel = summary.billCount === 1 ? "Bill" : "Bills";

  return (
    <div
      data-testid="sales-summary-card"
      className="flex flex-col gap-4 rounded-lg border border-edge-subtle bg-surface p-4 shadow-xs sm:p-5"
    >
      {/* Top section: Total Sales (prominent) + Completed Bill count badge */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="text-[13px] font-medium leading-[18px] text-fg-secondary">
            Total Sales
          </span>
          <AmountDisplay
            paise={summary.totalSalesPaise}
            hidden={amountsHidden}
            data-testid="summary-total-sales"
            className="text-[28px] font-bold leading-[34px] tracking-[-0.025em] text-fg-primary sm:text-[32px] sm:leading-[38px]"
          />
        </div>

        <span
          data-testid="summary-bill-count"
          className="ds-numeric inline-flex shrink-0 items-center gap-1.5 rounded-full border border-edge-subtle bg-surface-subtle px-2.5 py-1 text-[12px] font-semibold leading-4 text-fg-secondary"
        >
          <ReceiptText
            size={13}
            strokeWidth={2}
            className="text-fg-brand"
            aria-hidden="true"
          />
          <span>
            {summary.billCount} {billLabel}
          </span>
        </span>
      </div>

      {/* Subtle horizontal divider */}
      <div role="separator" className="h-px w-full bg-edge-subtle" />

      {/* Bottom section: Cash, UPI, and Credit breakdown */}
      <PaymentBreakdown
        cashPaise={summary.cashPaise}
        upiPaise={summary.upiPaise}
        creditPaise={summary.creditPaise}
        hidden={amountsHidden}
      />
    </div>
  );
}
