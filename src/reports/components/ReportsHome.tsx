import {
  AlertTriangle,
  Boxes,
  CalendarCheck,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Lightbulb,
  Lock,
  ShoppingBag,
  TrendingUp,
  Truck,
  Users,
  Wallet,
} from "lucide-react";
import { useState } from "react";
import { formatINRPaise, MASKED_AMOUNT } from "../../home/CurrencyFormatter";
import type { ReportsSummary } from "../analytics";
import { SalesVsPurchasesBarChart } from "../charts";
import { formatShortDate } from "../dateUtils";
import type { ReportViewId, UserRole } from "../types";

export interface ReportsHomeProps {
  summary: ReportsSummary;
  role: UserRole;
  masked: boolean;
  onOpenView: (view: ReportViewId) => void;
}

function money(paise: number, masked: boolean): string {
  return masked ? MASKED_AMOUNT : formatINRPaise(paise);
}

const REPORT_CARDS: {
  id: Exclude<ReportViewId, "home">;
  title: string;
  subtitle: string;
  icon: typeof TrendingUp;
  ownerOnly: boolean;
}[] = [
  {
    id: "sales",
    title: "Sales Report",
    subtitle: "Invoices, retail vs wholesale, categories & trends",
    icon: TrendingUp,
    ownerOnly: false,
  },
  {
    id: "purchases",
    title: "Purchase Report",
    subtitle: "Suppliers, goods received, freight & payables",
    icon: ShoppingBag,
    ownerOnly: true,
  },
  {
    id: "profit",
    title: "Profit Analytics",
    subtitle: "Historical COGS, gross profit & coverage",
    icon: Wallet,
    ownerOnly: true,
  },
  {
    id: "collections",
    title: "Cash & UPI Collections",
    subtitle: "Billing cash/UPI, credit collections & refunds",
    icon: Wallet,
    ownerOnly: true,
  },
  {
    id: "inventory",
    title: "Inventory Report",
    subtitle: "Valuation, low/out/negative & manual stock",
    icon: Boxes,
    ownerOnly: false,
  },
  {
    id: "customer_outstanding",
    title: "Customer Outstanding",
    subtitle: "FIFO aging, receivables & oldest unpaid bills",
    icon: Users,
    ownerOnly: true,
  },
  {
    id: "supplier_outstanding",
    title: "Supplier Outstanding",
    subtitle: "Payables, credits, aging & carrier dues",
    icon: Truck,
    ownerOnly: true,
  },
  {
    id: "damaged_stock",
    title: "Damaged Stock",
    subtitle: "Pending, repaired, returns & disposed loss",
    icon: AlertTriangle,
    ownerOnly: false,
  },
  {
    id: "daily_summary",
    title: "Daily Business Summary",
    subtitle: "Opening cash, drawer closing & UPI summary",
    icon: CalendarCheck,
    ownerOnly: true,
  },
  {
    id: "insights",
    title: "Business Insights",
    subtitle: "Top sellers, slow-movers & period change",
    icon: Lightbulb,
    ownerOnly: false,
  },
];

export function ReportsHome({
  summary,
  role,
  masked,
  onOpenView,
}: ReportsHomeProps) {
  const [expanded, setExpanded] = useState(false);
  const isOwner = role === "owner";

  const chartData =
    summary.dailyTrend.length <= 14 ? summary.dailyTrend : summary.monthlyTrend;

  return (
    <div className="flex flex-col gap-4">
      {/* 4 Primary Summary Metrics (Period vs As-of clearly tagged) */}
      <section
        aria-label="Primary metrics"
        className="grid grid-cols-2 gap-2.5 lg:grid-cols-4"
      >
        <div className="rounded-xl border border-edge-subtle bg-surface p-3.5">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
              Net Sales
            </span>
            <span className="text-[10px] font-medium text-fg-muted">
              Period
            </span>
          </div>
          <p className="ds-numeric mt-1 text-[19px] font-bold leading-6 text-fg-brand sm:text-[21px]">
            {money(summary.netSalesPaise, masked)}
          </p>
          <p className="mt-0.5 text-[11px] text-fg-secondary">
            {summary.totalBills} {summary.totalBills === 1 ? "bill" : "bills"}
          </p>
        </div>

        <div className="rounded-xl border border-edge-subtle bg-surface p-3.5">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
              Purchases
            </span>
            <span className="text-[10px] font-medium text-fg-muted">
              Period
            </span>
          </div>
          <p className="ds-numeric mt-1 text-[19px] font-bold leading-6 text-fg-primary sm:text-[21px]">
            {isOwner ? money(summary.netPurchasesPaise, masked) : "Owner only"}
          </p>
          <p className="mt-0.5 text-[11px] text-fg-secondary">
            {isOwner
              ? `${summary.goodsReceivedQtyTotal} pcs recd.`
              : "Restricted"}
          </p>
        </div>

        <div className="rounded-xl border border-edge-subtle bg-surface p-3.5">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
              Gross Profit
            </span>
            <span className="text-[10px] font-medium text-fg-muted">
              Period
            </span>
          </div>
          <p className="ds-numeric mt-1 text-[19px] font-bold leading-6 text-success-text sm:text-[21px]">
            {isOwner ? money(summary.grossProfitPaise, masked) : "Owner only"}
          </p>
          <p className="mt-0.5 text-[11px] text-fg-secondary">
            {isOwner
              ? summary.hasIncompleteCostCoverage
                ? "Partial cost data"
                : summary.grossMarginPct !== null
                  ? `${summary.grossMarginPct}% margin`
                  : "No costed sales"
              : "Restricted"}
          </p>
        </div>

        <div className="rounded-xl border border-edge-subtle bg-surface p-3.5">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
              Receivables
            </span>
            <span className="text-[10px] font-medium text-fg-muted">
              As of {formatShortDate(summary.asOfDate)}
            </span>
          </div>
          <p className="ds-numeric mt-1 text-[19px] font-bold leading-6 text-warning-text sm:text-[21px]">
            {isOwner
              ? money(summary.outstandingReceivablesAsOfPaise, masked)
              : "Owner only"}
          </p>
          <p className="mt-0.5 text-[11px] text-fg-secondary">
            {isOwner ? "Customer dues" : "Restricted"}
          </p>
        </div>
      </section>

      {/* Expandable Secondary Metrics */}
      <section className="overflow-hidden rounded-xl border border-edge-subtle bg-surface">
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((prev) => !prev)}
          className="ds-focus-ring flex min-h-touch w-full items-center justify-between px-4 py-2.5 text-left text-[13px] font-semibold text-fg-primary hover:bg-surface-subtle"
        >
          <span>More Metrics</span>
          {expanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
        </button>

        {expanded && (
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 border-t border-edge-subtle px-4 py-3 text-[12px] sm:grid-cols-4">
            <div>
              <dt className="text-fg-muted">Total Bills</dt>
              <dd className="ds-numeric font-bold text-fg-primary">
                {summary.totalBills}
              </dd>
            </div>
            <div>
              <dt className="text-fg-muted">Avg Bill Value</dt>
              <dd className="ds-numeric font-bold text-fg-primary">
                {money(summary.avgBillValuePaise, masked)}
              </dd>
            </div>
            <div>
              <dt className="text-fg-muted">Cash Received (Billing)</dt>
              <dd className="ds-numeric font-bold text-fg-primary">
                {isOwner
                  ? money(summary.cashAtBillingPaise, masked)
                  : "Owner only"}
              </dd>
            </div>
            <div>
              <dt className="text-fg-muted">UPI Received (Billing)</dt>
              <dd className="ds-numeric font-bold text-fg-primary">
                {isOwner
                  ? money(summary.upiAtBillingPaise, masked)
                  : "Owner only"}
              </dd>
            </div>
            <div>
              <dt className="text-fg-muted">Credit Issued (Period)</dt>
              <dd className="ds-numeric font-bold text-fg-primary">
                {isOwner
                  ? money(summary.creditIssuedPaise, masked)
                  : "Owner only"}
              </dd>
            </div>
            <div>
              <dt className="text-fg-muted">Customer Collections</dt>
              <dd className="ds-numeric font-bold text-fg-primary">
                {isOwner
                  ? money(summary.customerCollectionsTotalPaise, masked)
                  : "Owner only"}
              </dd>
            </div>
            <div className="col-span-2">
              <dt className="text-fg-muted">
                Supplier Payables (As of {formatShortDate(summary.asOfDate)})
              </dt>
              <dd className="ds-numeric font-bold text-fg-primary">
                {isOwner
                  ? money(summary.supplierPayablesAsOfPaise, masked)
                  : "Owner only"}
              </dd>
            </div>
          </dl>
        )}
      </section>

      {/* Sales vs Purchases Quick Chart (Owner only) */}
      {isOwner && (
        <section className="rounded-xl border border-edge-subtle bg-surface p-4">
          <h2 className="mb-3 text-[13px] font-bold text-fg-primary">
            Sales vs Purchases
          </h2>
          <SalesVsPurchasesBarChart data={chartData} masked={masked} />
        </section>
      )}

      {/* Report Category Navigation */}
      <section
        aria-label="Report categories"
        className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3"
      >
        {REPORT_CARDS.map((card) => {
          const Icon = card.icon;
          const locked = card.ownerOnly && !isOwner;
          return (
            <button
              key={card.id}
              type="button"
              disabled={locked}
              data-testid={`open-report-${card.id}`}
              onClick={() => onOpenView(card.id)}
              className={[
                "ds-focus-ring flex min-h-[64px] w-full items-center gap-3 rounded-xl border p-3.5 text-left transition-colors",
                locked
                  ? "cursor-not-allowed border-edge-subtle bg-bg-subtle/60 opacity-75"
                  : "border-edge-subtle bg-surface hover:border-brand-primary/40 hover:bg-surface-subtle",
              ].join(" ")}
            >
              <span
                className={[
                  "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg",
                  locked
                    ? "bg-bg-subtle text-fg-muted"
                    : "bg-brand-primary-soft text-fg-brand",
                ].join(" ")}
              >
                {locked ? <Lock size={18} /> : <Icon size={18} />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-bold text-fg-primary">
                  {card.title}
                </span>
                <span className="block truncate text-[12px] text-fg-secondary">
                  {locked ? "Owner access required" : card.subtitle}
                </span>
              </span>
              {!locked && (
                <ChevronRight size={18} className="shrink-0 text-fg-muted" />
              )}
            </button>
          );
        })}
      </section>
    </div>
  );
}
