import { AlertTriangle, ChevronRight, Lock } from "lucide-react";
import { useState } from "react";
import { Button, StatusBadge } from "../../design-system";
import { formatINRPaise, MASKED_AMOUNT } from "../../home/CurrencyFormatter";
import type { ReportsSummary } from "../analytics";
import {
  PaymentDistributionChart,
  SalesTrendLineChart,
  TopProductsBarChart,
} from "../charts";
import { formatShortDate } from "../dateUtils";
import type {
  DrilldownTransaction,
  TrendGranularity,
  UserRole,
} from "../types";

function money(paise: number, masked: boolean): string {
  return masked ? MASKED_AMOUNT : formatINRPaise(paise);
}

function OwnerOnlyGuard({ title }: { title: string }) {
  return (
    <div className="flex flex-col items-center rounded-xl border border-edge-subtle bg-surface px-5 py-12 text-center">
      <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-bg-subtle text-fg-muted">
        <Lock size={22} />
      </span>
      <h2 className="mt-3 text-[16px] font-bold text-fg-primary">
        {title} is Owner Only
      </h2>
      <p className="mt-1 max-w-xs text-[13px] text-fg-secondary">
        Financial costs, profits, supplier liabilities, and collections are
        restricted to the shop owner.
      </p>
    </div>
  );
}

function MetricRow({
  label,
  value,
  sublabel,
  tone = "default",
}: {
  label: string;
  value: string;
  sublabel?: string;
  tone?: "default" | "brand" | "success" | "warning" | "error";
}) {
  const toneClass =
    tone === "brand"
      ? "text-fg-brand"
      : tone === "success"
        ? "text-success-text"
        : tone === "warning"
          ? "text-warning-text"
          : tone === "error"
            ? "text-error-text"
            : "text-fg-primary";
  return (
    <div className="flex items-start justify-between gap-3 py-2 text-[13px]">
      <dt className="min-w-0 text-fg-secondary">
        {label}
        {sublabel && (
          <span className="block text-[11px] text-fg-muted">{sublabel}</span>
        )}
      </dt>
      <dd className={`ds-numeric shrink-0 text-right font-bold ${toneClass}`}>
        {value}
      </dd>
    </div>
  );
}

/* =========================== 1. SALES REPORT =========================== */
export function SalesReportView({
  summary,
  role,
  masked,
  onDrilldown,
}: {
  summary: ReportsSummary;
  role: UserRole;
  masked: boolean;
  onDrilldown: (title: string, rows: readonly DrilldownTransaction[]) => void;
}) {
  const [granularity, setGranularity] = useState<TrendGranularity>("daily");
  const trendData =
    granularity === "daily" ? summary.dailyTrend : summary.monthlyTrend;

  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-xl border border-edge-subtle bg-surface px-4 py-2">
        <dl className="divide-y divide-edge-subtle">
          <MetricRow
            label="Gross Sales"
            value={money(summary.grossSalesPaise, masked)}
          />
          <MetricRow
            label="Discounts"
            value={
              summary.discountsPaise > 0
                ? `−${money(summary.discountsPaise, masked)}`
                : money(0, masked)
            }
          />
          <MetricRow
            label="Sales Returns"
            value={
              summary.salesReturnsPaise > 0
                ? `−${money(summary.salesReturnsPaise, masked)}`
                : money(0, masked)
            }
            tone={summary.salesReturnsPaise > 0 ? "warning" : "default"}
          />
          <MetricRow
            label="Net Sales"
            value={money(summary.netSalesPaise, masked)}
            tone="brand"
          />
          <MetricRow
            label="Total Invoices"
            value={String(summary.totalBills)}
          />
          <MetricRow
            label="Average Bill Value"
            value={money(summary.avgBillValuePaise, masked)}
          />
        </dl>

        <div className="border-t border-edge-subtle py-2.5">
          <Button
            type="button"
            variant="outline"
            trailingIcon={<ChevronRight />}
            onClick={() =>
              onDrilldown("Sales Invoices", summary.salesDrilldown)
            }
            className="min-h-touch w-full justify-between"
          >
            <span>View Sales Invoices ({summary.salesDrilldown.length})</span>
          </Button>
        </div>
      </section>

      {/* Daily / Monthly Trend */}
      <section className="rounded-xl border border-edge-subtle bg-surface p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-[14px] font-bold text-fg-primary">Sales Trend</h2>
          <div
            role="group"
            aria-label="Trend granularity"
            className="inline-flex rounded-lg border border-edge-subtle bg-bg-subtle p-0.5"
          >
            {(["daily", "monthly"] as const).map((g) => (
              <button
                key={g}
                type="button"
                aria-pressed={granularity === g}
                onClick={() => setGranularity(g)}
                className={[
                  "ds-focus-ring inline-flex min-h-[34px] items-center rounded-md px-2.5 text-[12px] font-semibold capitalize",
                  granularity === g
                    ? "bg-surface text-fg-primary shadow-xs"
                    : "text-fg-secondary",
                ].join(" ")}
              >
                {g}
              </button>
            ))}
          </div>
        </div>
        <SalesTrendLineChart data={trendData} masked={masked} />
      </section>

      {/* Retail vs Wholesale */}
      <section className="rounded-xl border border-edge-subtle bg-surface p-4">
        <h2 className="mb-2.5 text-[14px] font-bold text-fg-primary">
          Retail vs Wholesale
        </h2>
        <PaymentDistributionChart
          masked={masked}
          segments={[
            {
              label: "Retail Sales",
              amountPaise: summary.retailSalesPaise,
              color: "var(--brand-primary)",
            },
            {
              label: "Wholesale Sales",
              amountPaise: summary.wholesaleSalesPaise,
              color: "#142338",
            },
          ]}
        />
      </section>

      {/* Top Selling Products */}
      <section className="rounded-xl border border-edge-subtle bg-surface p-4">
        <h2 className="mb-3 text-[14px] font-bold text-fg-primary">
          Top Selling Products
        </h2>
        <TopProductsBarChart
          masked={masked}
          items={summary.productPerformance.slice(0, 6).map((p) => ({
            key: p.sku,
            label: p.name,
            sublabel: `${p.category} · ${p.qtySold} pcs sold`,
            value: Math.max(0, p.netSalesPaise),
          }))}
        />
      </section>

      {/* Category-wise Sales */}
      <section className="rounded-xl border border-edge-subtle bg-surface px-4 py-3">
        <h2 className="mb-1 text-[14px] font-bold text-fg-primary">
          Category-wise Sales
        </h2>
        <dl className="divide-y divide-edge-subtle">
          {summary.categoryPerformance.map((cat) => (
            <MetricRow
              key={cat.category}
              label={cat.category}
              sublabel={`${cat.qtySold} pcs`}
              value={money(cat.netSalesPaise, masked)}
            />
          ))}
        </dl>
      </section>

      {/* Staff-wise Sales (Owner only) */}
      {role === "owner" && (
        <section className="rounded-xl border border-edge-subtle bg-surface px-4 py-3">
          <h2 className="mb-1 text-[14px] font-bold text-fg-primary">
            Staff-wise Sales
          </h2>
          <dl className="divide-y divide-edge-subtle">
            {summary.staffSales.map((st) => (
              <MetricRow
                key={st.staffId}
                label={st.staffName}
                sublabel={`${st.billCount} ${st.billCount === 1 ? "bill" : "bills"}`}
                value={money(st.netSalesPaise, masked)}
              />
            ))}
          </dl>
        </section>
      )}
    </div>
  );
}

/* =========================== 2. PURCHASE REPORT =========================== */
export function PurchaseReportView({
  summary,
  role,
  masked,
  onDrilldown,
}: {
  summary: ReportsSummary;
  role: UserRole;
  masked: boolean;
  onDrilldown: (title: string, rows: readonly DrilldownTransaction[]) => void;
}) {
  if (role !== "owner") return <OwnerOnlyGuard title="Purchase Report" />;

  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-xl border border-edge-subtle bg-surface px-4 py-2">
        <dl className="divide-y divide-edge-subtle">
          <MetricRow
            label="Total Purchases (Supplier Payable)"
            value={money(summary.grossPurchasesPaise, masked)}
          />
          <MetricRow
            label="Purchase Returns"
            value={
              summary.purchaseReturnsPaise > 0
                ? `−${money(summary.purchaseReturnsPaise, masked)}`
                : money(0, masked)
            }
          />
          <MetricRow
            label="Net Purchases"
            value={money(summary.netPurchasesPaise, masked)}
            tone="brand"
          />
          <MetricRow
            label="Goods Received"
            value={`${summary.goodsReceivedQtyTotal} / ${summary.billedQtyTotal} pcs`}
          />
          <MetricRow
            label="Supplier Freight"
            sublabel="Included in supplier payable"
            value={money(summary.supplierFreightPaise, masked)}
          />
          <MetricRow
            label="External Carrier Freight"
            sublabel="Separate carrier account — NOT supplier due"
            value={money(summary.externalCarrierFreightPaise, masked)}
          />
          <MetricRow
            label="Paid to Suppliers (Period)"
            value={money(summary.supplierPaidInPeriodPaise, masked)}
          />
          <MetricRow
            label={`Supplier Balance (As of ${formatShortDate(summary.asOfDate)})`}
            value={money(summary.supplierPayablesAsOfPaise, masked)}
            tone="warning"
          />
          <MetricRow
            label={`Carrier Balance (As of ${formatShortDate(summary.asOfDate)})`}
            sublabel="Tracked separately from suppliers"
            value={money(summary.externalCarrierPayablesAsOfPaise, masked)}
          />
        </dl>

        <div className="border-t border-edge-subtle py-2.5">
          <Button
            type="button"
            variant="outline"
            trailingIcon={<ChevronRight />}
            onClick={() =>
              onDrilldown("Purchase Bills", summary.purchasesDrilldown)
            }
            className="min-h-touch w-full justify-between"
          >
            <span>
              View Purchase Bills ({summary.purchasesDrilldown.length})
            </span>
          </Button>
        </div>
      </section>

      {/* Supplier-wise Purchases */}
      <section className="rounded-xl border border-edge-subtle bg-surface px-4 py-3">
        <h2 className="mb-1 text-[14px] font-bold text-fg-primary">
          Supplier-wise Purchases
        </h2>
        {summary.supplierPurchases.length === 0 ? (
          <p className="py-4 text-center text-[12px] text-fg-muted">
            No purchases in this date range.
          </p>
        ) : (
          <dl className="divide-y divide-edge-subtle">
            {summary.supplierPurchases.map((sup) => (
              <MetricRow
                key={sup.supplierId}
                label={sup.supplierName}
                sublabel={`${sup.billCount} bills · Paid ${money(sup.paidPaise, masked)} · Due as-of ${money(sup.outstandingAsOfPaise, masked)}`}
                value={money(sup.supplierPayablePaise, masked)}
              />
            ))}
          </dl>
        )}
      </section>

      {/* Product-wise Purchases */}
      <section className="rounded-xl border border-edge-subtle bg-surface px-4 py-3">
        <h2 className="mb-1 text-[14px] font-bold text-fg-primary">
          Product-wise Purchases
        </h2>
        {summary.productPurchases.length === 0 ? (
          <p className="py-4 text-center text-[12px] text-fg-muted">
            No purchased products in this range.
          </p>
        ) : (
          <dl className="divide-y divide-edge-subtle">
            {summary.productPurchases.map((pp) => (
              <MetricRow
                key={pp.sku}
                label={pp.name}
                sublabel={`Billed ${pp.billedQty} · Recd ${pp.receivedQty} pcs`}
                value={money(pp.totalPaise, masked)}
              />
            ))}
          </dl>
        )}
      </section>
    </div>
  );
}

/* =========================== 3. PROFIT ANALYTICS =========================== */
export function ProfitAnalyticsView({
  summary,
  role,
  masked,
}: {
  summary: ReportsSummary;
  role: UserRole;
  masked: boolean;
}) {
  if (role !== "owner") return <OwnerOnlyGuard title="Profit Analytics" />;

  return (
    <div className="flex flex-col gap-4">
      {summary.hasIncompleteCostCoverage && (
        <div
          role="status"
          data-testid="incomplete-cost-banner"
          className="flex items-start gap-2 rounded-xl border border-warning-border bg-warning-soft px-3.5 py-2.5 text-[12px] leading-5 text-warning-text"
        >
          <AlertTriangle size={16} className="mt-0.5 shrink-0" />
          <span>
            <strong>Incomplete cost coverage:</strong>{" "}
            {summary.uncostedLinesCount} sold{" "}
            {summary.uncostedLinesCount === 1 ? "line has" : "lines have"}{" "}
            unknown historical cost (
            {money(summary.uncostedNetSalesPaise, masked)} revenue). Missing
            costs are excluded — never assumed zero.
          </span>
        </div>
      )}

      <section className="rounded-xl border border-edge-subtle bg-surface px-4 py-2">
        <dl className="divide-y divide-edge-subtle">
          <MetricRow
            label="Net Sales (Total)"
            value={money(summary.netSalesPaise, masked)}
          />
          <MetricRow
            label="Costed Net Sales"
            sublabel={
              summary.costCoveragePct !== null
                ? `${summary.costCoveragePct}% coverage`
                : "No costed sales"
            }
            value={money(summary.costedNetSalesPaise, masked)}
          />
          <MetricRow
            label="Historical COGS"
            sublabel="Snapshot moving average cost at time of sale"
            value={money(summary.cogsPaise, masked)}
          />
          <MetricRow
            label="Gross Profit"
            sublabel="Costed Net Sales − Historical COGS (never Sales − Purchases)"
            value={money(summary.grossProfitPaise, masked)}
            tone="success"
          />
          <MetricRow
            label="Gross Margin %"
            value={
              summary.grossMarginPct !== null
                ? `${summary.grossMarginPct}%`
                : "N/A"
            }
            tone="brand"
          />
        </dl>
        <p className="border-t border-edge-subtle py-2.5 text-[11px] text-fg-muted">
          Net Profit is not displayed because operating expense tracking is not
          included in this module.
        </p>
      </section>

      {/* Product-wise Profit */}
      <section className="rounded-xl border border-edge-subtle bg-surface px-4 py-3">
        <h2 className="mb-1 text-[14px] font-bold text-fg-primary">
          Product-wise Gross Profit
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-[12px]">
            <thead>
              <tr className="border-b border-edge-default text-left text-[11px] font-semibold uppercase tracking-[0.04em] text-fg-muted">
                <th className="py-2 pr-2">Product</th>
                <th className="py-2 px-2 text-right">Net Sales</th>
                <th className="py-2 px-2 text-right">Profit</th>
                <th className="py-2 pl-2 text-right">Margin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-edge-subtle">
              {summary.productPerformance.map((p) => (
                <tr key={p.sku}>
                  <td className="py-2 pr-2">
                    <span className="block font-medium text-fg-primary">
                      {p.name}
                    </span>
                    {p.hasMissingCost && (
                      <span className="mt-0.5 inline-block">
                        <StatusBadge variant="warning">
                          Cost missing
                        </StatusBadge>
                      </span>
                    )}
                  </td>
                  <td className="ds-numeric py-2 px-2 text-right whitespace-nowrap">
                    {money(p.netSalesPaise, masked)}
                  </td>
                  <td className="ds-numeric py-2 px-2 text-right font-semibold whitespace-nowrap text-success-text">
                    {p.grossProfitPaise === null
                      ? "N/A"
                      : money(p.grossProfitPaise, masked)}
                  </td>
                  <td className="ds-numeric py-2 pl-2 text-right whitespace-nowrap text-fg-secondary">
                    {p.marginPct === null ? "N/A" : `${p.marginPct}%`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Category-wise Profit */}
      <section className="rounded-xl border border-edge-subtle bg-surface px-4 py-3">
        <h2 className="mb-1 text-[14px] font-bold text-fg-primary">
          Category-wise Gross Profit
        </h2>
        <dl className="divide-y divide-edge-subtle">
          {summary.categoryPerformance.map((cat) => (
            <MetricRow
              key={cat.category}
              label={cat.category}
              sublabel={
                cat.hasMissingCost
                  ? "Includes uncosted sales"
                  : cat.marginPct !== null
                    ? `${cat.marginPct}% margin`
                    : "No costed sales"
              }
              value={
                cat.grossProfitPaise === null
                  ? "N/A"
                  : money(cat.grossProfitPaise, masked)
              }
              tone="success"
            />
          ))}
        </dl>
      </section>
    </div>
  );
}

/* =========================== 4. COLLECTIONS REPORT =========================== */
export function CollectionsReportView({
  summary,
  role,
  masked,
  onDrilldown,
}: {
  summary: ReportsSummary;
  role: UserRole;
  masked: boolean;
  onDrilldown: (title: string, rows: readonly DrilldownTransaction[]) => void;
}) {
  if (role !== "owner") {
    return <OwnerOnlyGuard title="Cash & UPI Collections" />;
  }

  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-xl border border-edge-subtle bg-surface p-4">
        <h2 className="mb-3 text-[14px] font-bold text-fg-primary">
          Payment Method Breakdown
        </h2>
        <PaymentDistributionChart
          masked={masked}
          segments={[
            {
              label: "Cash at Billing",
              amountPaise: summary.cashAtBillingPaise,
              color: "var(--brand-primary)",
            },
            {
              label: "UPI at Billing",
              amountPaise: summary.upiAtBillingPaise,
              color: "#142338",
            },
            {
              label: "Credit Collections (Cash)",
              amountPaise: summary.customerCollectionsCashPaise,
              color: "#0e9f6e",
            },
            {
              label: "Credit Collections (UPI)",
              amountPaise: summary.customerCollectionsUpiPaise,
              color: "#3b82f6",
            },
          ]}
        />
      </section>

      <section className="rounded-xl border border-edge-subtle bg-surface px-4 py-2">
        <dl className="divide-y divide-edge-subtle">
          <MetricRow
            label="Cash Received at Billing"
            sublabel={`Change returned (${money(summary.changeReturnedTotalPaise, masked)}) excluded`}
            value={money(summary.cashAtBillingPaise, masked)}
            tone="brand"
          />
          <MetricRow
            label="UPI Received at Billing"
            value={money(summary.upiAtBillingPaise, masked)}
            tone="brand"
          />
          <MetricRow
            label="Previous Credit Collections"
            sublabel="Not counted as new sales revenue"
            value={money(summary.customerCollectionsTotalPaise, masked)}
            tone="success"
          />
          <MetricRow
            label="New Credit Sales Issued"
            value={money(summary.creditIssuedPaise, masked)}
            tone="warning"
          />
          <MetricRow
            label="Refunds (Cash / UPI)"
            value={money(
              summary.refundsCashPaise + summary.refundsUpiPaise,
              masked,
            )}
          />
          <MetricRow
            label="Refunds (Credit Adjustment)"
            value={money(summary.refundsCreditAdjPaise, masked)}
          />
          <MetricRow
            label="Supplier Payments"
            value={money(summary.supplierPaidInPeriodPaise, masked)}
          />
          <MetricRow
            label="External Carrier Payments"
            value={money(summary.carrierPaidInPeriodPaise, masked)}
          />
          <MetricRow
            label="Other Cash Out / In"
            value={`Out ${money(summary.otherCashOutPaise, masked)} · In ${money(summary.otherCashInPaise, masked)}`}
          />
        </dl>

        <div className="border-t border-edge-subtle py-2.5">
          <Button
            type="button"
            variant="outline"
            trailingIcon={<ChevronRight />}
            onClick={() =>
              onDrilldown("Credit Collections", summary.collectionsDrilldown)
            }
            className="min-h-touch w-full justify-between"
          >
            <span>
              View Credit Collections ({summary.collectionsDrilldown.length})
            </span>
          </Button>
        </div>
      </section>
    </div>
  );
}

/* =========================== 5. BUSINESS INSIGHTS =========================== */
export function BusinessInsightsView({
  summary,
  role,
  masked,
}: {
  summary: ReportsSummary;
  role: UserRole;
  masked: boolean;
}) {
  const bestSellers = summary.productPerformance
    .slice()
    .sort((a, b) => b.qtySold - a.qtySold)
    .slice(0, 5);

  const highestRevenue = summary.productPerformance.slice(0, 5);

  const highestProfit = summary.productPerformance
    .filter((p) => p.grossProfitPaise !== null)
    .sort((a, b) => (b.grossProfitPaise ?? 0) - (a.grossProfitPaise ?? 0))
    .slice(0, 5);

  const comp = summary.comparison;

  return (
    <div className="flex flex-col gap-4">
      {/* Period Comparison */}
      <section className="rounded-xl border border-edge-subtle bg-surface p-4">
        <h2 className="text-[14px] font-bold text-fg-primary">
          Previous Period Comparison
        </h2>
        <p className="mt-0.5 text-[12px] text-fg-secondary">
          vs {formatShortDate(comp.previousRange.startDate)} –{" "}
          {formatShortDate(comp.previousRange.endDate)}
        </p>
        <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2">
          <span className="ds-numeric text-[20px] font-bold text-fg-brand">
            {money(comp.currentNetSalesPaise, masked)}
          </span>
          {comp.changePct === null ? (
            <StatusBadge variant="neutral">No prior baseline (N/A)</StatusBadge>
          ) : (
            <StatusBadge variant={comp.changePct >= 0 ? "success" : "error"}>
              {comp.changePct >= 0 ? "+" : ""}
              {comp.changePct}%
            </StatusBadge>
          )}
        </div>
        <p className="mt-1 text-[12px] text-fg-secondary">
          Previous period:{" "}
          {comp.hasPreviousData
            ? money(comp.previousNetSalesPaise, masked)
            : "Unavailable"}
        </p>
      </section>

      {/* Best-selling by Qty */}
      <section className="rounded-xl border border-edge-subtle bg-surface p-4">
        <h2 className="mb-3 text-[14px] font-bold text-fg-primary">
          Best-selling Products (Qty)
        </h2>
        <TopProductsBarChart
          masked={false}
          valueFormatter={(v) => `${v} pcs`}
          items={bestSellers.map((p) => ({
            key: p.sku,
            label: p.name,
            sublabel: p.category,
            value: p.qtySold,
          }))}
        />
      </section>

      {/* Highest Revenue */}
      <section className="rounded-xl border border-edge-subtle bg-surface p-4">
        <h2 className="mb-3 text-[14px] font-bold text-fg-primary">
          Highest Revenue Products
        </h2>
        <TopProductsBarChart
          masked={masked}
          items={highestRevenue.map((p) => ({
            key: p.sku,
            label: p.name,
            sublabel: `${p.qtySold} pcs sold`,
            value: Math.max(0, p.netSalesPaise),
          }))}
        />
      </section>

      {/* Highest Gross Profit (Owner only) */}
      {role === "owner" && (
        <section className="rounded-xl border border-edge-subtle bg-surface p-4">
          <h2 className="mb-3 text-[14px] font-bold text-fg-primary">
            Highest Gross Profit (Costed Only)
          </h2>
          <TopProductsBarChart
            masked={masked}
            items={highestProfit.map((p) => ({
              key: p.sku,
              label: p.name,
              sublabel:
                p.marginPct !== null ? `${p.marginPct}% margin` : undefined,
              value: Math.max(0, p.grossProfitPaise ?? 0),
            }))}
          />
        </section>
      )}

      {/* Slow-moving products */}
      <section className="rounded-xl border border-edge-subtle bg-surface px-4 py-3">
        <h2 className="mb-1 text-[14px] font-bold text-fg-primary">
          Slow-moving Products
        </h2>
        <p className="mb-2 text-[12px] text-fg-secondary">
          Catalog products with 0 sales in the selected date range.
        </p>
        {summary.slowMovingProducts.length === 0 ? (
          <p className="py-3 text-[12px] text-fg-muted">
            Every catalog product recorded sales in this period.
          </p>
        ) : (
          <ul className="divide-y divide-edge-subtle text-[13px]">
            {summary.slowMovingProducts.map((p) => (
              <li
                key={p.sku}
                className="flex items-center justify-between gap-2 py-2"
              >
                <span className="truncate font-medium text-fg-primary">
                  {p.name}
                </span>
                <span className="shrink-0 text-[11px] font-semibold text-fg-muted">
                  {p.sku}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
