import { ChevronDown, ChevronUp, Eye, EyeOff, Lock } from "lucide-react";
import { useState } from "react";
import { MASKED_AMOUNT, formatINRPaise } from "../home/CurrencyFormatter";
import { canViewSalesFinancialSummary } from "./salesRules";
import type {
  SalesDatePreset,
  SalesPermissionRole,
  SalesSummaryMetrics,
} from "./types";

const PERIOD_LABELS: Readonly<Record<SalesDatePreset, string>> = {
  today: "Today",
  yesterday: "Yesterday",
  last_7_days: "7 Days",
  this_month: "This Month",
  custom: "Custom",
  all: "All Time",
};

export interface SalesDashboardProps {
  metrics: SalesSummaryMetrics;
  datePreset: SalesDatePreset;
  role: SalesPermissionRole;
  hidden: boolean;
  onToggleHidden: () => void;
}

/**
 * Single compact summary panel displaying 4 primary metrics initially:
 * Net Sales | Bills | Received | Due
 * Expanding reveals Gross Sales, Discounts, Cash, UPI, Credit Issued,
 * Subsequent Collections, Returns, and Cancellations.
 */
export function SalesDashboard({
  metrics,
  datePreset,
  role,
  hidden,
  onToggleHidden,
}: SalesDashboardProps) {
  const [expanded, setExpanded] = useState(false);
  const canViewMoney = canViewSalesFinancialSummary(role);
  const money = (paise: number) =>
    hidden ? MASKED_AMOUNT : formatINRPaise(paise);

  if (!canViewMoney) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-lg border border-edge-subtle bg-surface px-3 py-2.5">
        <div className="flex items-center gap-2 text-[12px] font-medium text-fg-secondary">
          <Lock size={14} className="shrink-0 text-fg-muted" aria-hidden="true" />
          <span>Sales summary restricted to Owner</span>
        </div>
        <span className="ds-numeric shrink-0 rounded-full bg-bg-subtle px-2.5 py-0.5 text-[12px] font-bold text-fg-primary">
          {metrics.totalBills} Bills
        </span>
      </div>
    );
  }

  const checkoutReceived = metrics.cashReceivedPaise + metrics.upiReceivedPaise;

  return (
    <section
      aria-label="Sales summary"
      className="overflow-hidden rounded-lg border border-edge-subtle bg-surface"
    >
      {/* Compact 4-column primary strip (~66px) */}
      <div className="grid grid-cols-4 divide-x divide-edge-subtle">
        <div className="flex min-h-[62px] flex-col items-center justify-center px-1 py-1.5 text-center">
          <span className="text-[10px] font-medium leading-tight text-fg-muted sm:text-[11px]">
            Net Sales
          </span>
          <span className="ds-numeric mt-0.5 truncate text-[14px] font-bold leading-tight text-fg-primary sm:text-[17px]">
            {money(metrics.netSalesPaise)}
          </span>
        </div>
        <div className="flex min-h-[62px] flex-col items-center justify-center px-1 py-1.5 text-center">
          <span className="text-[10px] font-medium leading-tight text-fg-muted sm:text-[11px]">
            Bills
          </span>
          <span className="ds-numeric mt-0.5 text-[14px] font-bold leading-tight text-fg-primary sm:text-[17px]">
            {metrics.totalBills}
          </span>
        </div>
        <div className="flex min-h-[62px] flex-col items-center justify-center px-1 py-1.5 text-center">
          <span className="text-[10px] font-medium leading-tight text-fg-muted sm:text-[11px]">
            Received
          </span>
          <span className="ds-numeric mt-0.5 truncate text-[14px] font-bold leading-tight text-success-text sm:text-[17px]">
            {money(checkoutReceived)}
          </span>
        </div>
        <div className="flex min-h-[62px] flex-col items-center justify-center px-1 py-1.5 text-center">
          <span className="text-[10px] font-medium leading-tight text-fg-muted sm:text-[11px]">
            Due
          </span>
          <span
            className={`ds-numeric mt-0.5 truncate text-[14px] font-bold leading-tight sm:text-[17px] ${metrics.outstandingBalancePaise > 0 ? "text-error-text" : "text-fg-muted"}`}
          >
            {money(metrics.outstandingBalancePaise)}
          </span>
        </div>
      </div>

      {/* Slim control bar: period label + Expand toggle + Privacy Eye toggle */}
      <div className="flex min-h-[38px] items-center justify-between border-t border-edge-subtle bg-surface-subtle px-2.5">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className="ds-focus-ring inline-flex min-h-[34px] items-center gap-1 rounded px-1.5 text-[11px] font-semibold text-fg-secondary hover:text-fg-primary"
        >
          <span>{PERIOD_LABELS[datePreset]} · Breakdown</span>
          {expanded ? (
            <ChevronUp size={14} aria-hidden="true" />
          ) : (
            <ChevronDown size={14} aria-hidden="true" />
          )}
        </button>

        <button
          type="button"
          onClick={onToggleHidden}
          aria-label={hidden ? "Show sales amounts" : "Hide sales amounts"}
          aria-pressed={hidden}
          className="ds-focus-ring inline-flex h-[34px] w-[34px] items-center justify-center rounded text-fg-muted hover:bg-bg-subtle hover:text-fg-primary"
        >
          {hidden ? (
            <EyeOff size={15} aria-hidden="true" />
          ) : (
            <Eye size={15} aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Expandable detailed breakdown */}
      {expanded && (
        <div className="grid grid-cols-2 gap-px border-t border-edge-subtle bg-edge-subtle text-[12px] sm:grid-cols-4">
          {[
            { label: "Gross Sales", val: money(metrics.grossSalesPaise), tone: "text-fg-primary" },
            { label: "Discounts", val: `-${money(metrics.discountsPaise)}`, tone: "text-fg-secondary" },
            { label: "Cash Received", val: money(metrics.cashReceivedPaise), tone: "text-success-text" },
            { label: "UPI Received", val: money(metrics.upiReceivedPaise), tone: "text-info-text" },
            { label: "Credit Issued", val: money(metrics.creditIssuedPaise), tone: "text-warning-text" },
            { label: "Collections (Later)", val: money(metrics.subsequentCollectionsPaise), tone: "text-fg-brand" },
            { label: "Returns", val: money(metrics.returnsPaise), tone: "text-warning-text" },
            {
              label: `Cancelled (${metrics.cancelledBills})`,
              val: money(metrics.cancelledAmountPaise),
              tone: "text-fg-muted",
            },
          ].map((item) => (
            <div key={item.label} className="bg-surface px-3 py-2">
              <p className="text-[11px] text-fg-muted">{item.label}</p>
              <p className={`ds-numeric font-bold ${item.tone}`}>{item.val}</p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
