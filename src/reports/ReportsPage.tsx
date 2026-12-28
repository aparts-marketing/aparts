import {
  ArrowLeft,
  Calendar,
  Download,
  Eye,
  EyeOff,
  Printer,
} from "lucide-react";
import { useMemo, useState } from "react";
import { ApartsLogo } from "../brand";
import { StatusBadge } from "../design-system";
import { computeReportsSummary } from "./analytics";
import { DateRangeSheet } from "./components/DateRangeSheet";
import { DrilldownDrawer } from "./components/DrilldownDrawer";
import {
  CustomerOutstandingView,
  DailyBusinessSummaryView,
  DamagedStockView,
  InventoryReportView,
  SupplierOutstandingView,
} from "./components/Phase162Views";
import {
  BusinessInsightsView,
  CollectionsReportView,
  ProfitAnalyticsView,
  PurchaseReportView,
  SalesReportView,
} from "./components/ReportDetailViews";
import { ReportsHome } from "./components/ReportsHome";
import {
  DATE_PRESET_LABELS,
  formatDateRangeLabel,
  resolveDatePreset,
} from "./dateUtils";
import {
  buildReportCsv,
  downloadCsvFile,
  formatExportMoney,
  printActiveReport,
} from "./exportUtils";
import {
  computeCustomerOutstandingReport,
  computeDailyBusinessSummary,
  computeDamagedStockReport,
  computeInventoryReport,
  computeSupplierOutstandingReport,
} from "./phase162Analytics";
import { DEMO_REPORTS_DATASET } from "./sampleData";
import type {
  DateRange,
  DrilldownTransaction,
  ReportsDataAdapters,
  ReportViewId,
  UserRole,
} from "./types";

export interface ReportsPageProps extends ReportsDataAdapters {
  role?: UserRole;
  initialHideAmounts?: boolean;
  onPrivacyChange?: (hidden: boolean) => void;
  onBack?: () => void;
}

const VIEW_TITLES: Record<ReportViewId, string> = {
  home: "Reports",
  sales: "Sales Report",
  purchases: "Purchase Report",
  profit: "Profit Analytics",
  collections: "Cash & UPI Collections",
  insights: "Business Insights",
  inventory: "Inventory Report",
  customer_outstanding: "Customer Outstanding",
  supplier_outstanding: "Supplier Outstanding",
  damaged_stock: "Damaged Stock",
  daily_summary: "Daily Business Summary",
};

const OWNER_ONLY_VIEWS = new Set<ReportViewId>([
  "purchases",
  "profit",
  "collections",
  "customer_outstanding",
  "supplier_outstanding",
  "daily_summary",
]);

export function ReportsPage({
  role = "owner",
  initialHideAmounts = false,
  onPrivacyChange,
  dataset = DEMO_REPORTS_DATASET,
  onBack,
}: ReportsPageProps) {
  const [view, setView] = useState<ReportViewId>("home");
  const [dateRange, setDateRange] = useState<DateRange>(() =>
    resolveDatePreset("last_7_days", dataset.referenceToday),
  );
  const [dailyDate, setDailyDate] = useState<string>(dataset.referenceToday);
  const [dateSheetOpen, setDateSheetOpen] = useState(false);
  const [hideAmounts, setHideAmounts] = useState(initialHideAmounts);
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const [drilldown, setDrilldown] = useState<{
    title: string;
    rows: readonly DrilldownTransaction[];
  } | null>(null);

  const summary = useMemo(
    () => computeReportsSummary(dataset, dateRange),
    [dataset, dateRange],
  );
  const inventoryReport = useMemo(
    () => computeInventoryReport(dataset, summary),
    [dataset, summary],
  );
  const customerOutstanding = useMemo(
    () => computeCustomerOutstandingReport(dataset, dateRange.endDate),
    [dataset, dateRange.endDate],
  );
  const supplierOutstanding = useMemo(
    () => computeSupplierOutstandingReport(dataset, dateRange.endDate),
    [dataset, dateRange.endDate],
  );
  const damagedReport = useMemo(
    () => computeDamagedStockReport(dataset, dateRange),
    [dataset, dateRange],
  );
  const dailySummary = useMemo(
    () => computeDailyBusinessSummary(dataset, dailyDate),
    [dailyDate, dataset],
  );

  const periodLabel =
    view === "daily_summary"
      ? dailyDate
      : `${DATE_PRESET_LABELS[dateRange.preset]} (${formatDateRangeLabel(dateRange)})`;

  const isRestrictedView = OWNER_ONLY_VIEWS.has(view) && role !== "owner";

  const handleExportCsv = () => {
    if (isRestrictedView) {
      setExportNotice("Export blocked: Owner permission required.");
      return;
    }

    let csv = "";
    const meta = {
      reportTitle: VIEW_TITLES[view],
      periodLabel,
      isDemoData: dataset.isDemoData,
    };

    if (view === "inventory") {
      const headers =
        role === "owner"
          ? [
              "SKU",
              "Product",
              "Category",
              "Mode",
              "Stock",
              "Avg Cost Val",
              "Retail Val",
            ]
          : ["SKU", "Product", "Category", "Mode", "Stock", "Retail Val"];
      const rows = inventoryReport.allItems.map((i) => {
        const isManual = i.trackingMode === "manual";
        const stockText = isManual
          ? (i.manualLevel ?? "Not set")
          : i.qty === null
            ? "Not set"
            : String(i.qty);
        const costVal =
          !isManual && i.qty !== null && i.qty > 0 && i.avgCostPaise !== null
            ? i.qty * i.avgCostPaise
            : null;
        const retVal =
          !isManual &&
          i.qty !== null &&
          i.qty > 0 &&
          i.retailPricePaise !== null
            ? i.qty * i.retailPricePaise
            : null;
        return role === "owner"
          ? [
              i.sku,
              i.name,
              i.category,
              i.trackingMode,
              stockText,
              formatExportMoney(costVal, hideAmounts),
              formatExportMoney(retVal, hideAmounts),
            ]
          : [
              i.sku,
              i.name,
              i.category,
              i.trackingMode,
              stockText,
              formatExportMoney(retVal, hideAmounts),
            ];
      });
      csv = buildReportCsv({ ...meta, headers, rows });
    } else if (view === "customer_outstanding") {
      csv = buildReportCsv({
        ...meta,
        headers: [
          "Customer",
          "Opening Due",
          "Credit Issued",
          "Payments",
          "Remaining Balance",
          "Oldest Unpaid",
        ],
        rows: customerOutstanding.rows.map((r) => [
          r.customerName,
          formatExportMoney(r.openingDuePaise, hideAmounts),
          formatExportMoney(r.creditIssuedAsOfPaise, hideAmounts),
          formatExportMoney(r.paymentsReceivedAsOfPaise, hideAmounts),
          formatExportMoney(r.remainingBalancePaise, hideAmounts),
          r.oldestUnpaidLabel ?? "—",
        ]),
        totalRow: [
          "TOTAL",
          formatExportMoney(
            customerOutstanding.totalOpeningDuesPaise,
            hideAmounts,
          ),
          formatExportMoney(
            customerOutstanding.totalCreditIssuedAsOfPaise,
            hideAmounts,
          ),
          formatExportMoney(
            customerOutstanding.totalPaymentsReceivedAsOfPaise,
            hideAmounts,
          ),
          formatExportMoney(
            customerOutstanding.totalReceivablesPaise,
            hideAmounts,
          ),
          "",
        ],
      });
    } else if (view === "supplier_outstanding") {
      csv = buildReportCsv({
        ...meta,
        headers: [
          "Supplier",
          "Purchases",
          "Returns",
          "Payments",
          "Remaining Payable",
        ],
        rows: supplierOutstanding.rows.map((r) => [
          r.supplierName,
          formatExportMoney(r.purchasesAsOfPaise, hideAmounts),
          formatExportMoney(r.returnsAsOfPaise, hideAmounts),
          formatExportMoney(r.paymentsAsOfPaise, hideAmounts),
          formatExportMoney(r.remainingPayablePaise, hideAmounts),
        ]),
        totalRow: [
          "TOTAL",
          "",
          "",
          "",
          formatExportMoney(
            supplierOutstanding.totalSupplierPayablesPaise,
            hideAmounts,
          ),
        ],
      });
    } else if (view === "damaged_stock") {
      csv = buildReportCsv({
        ...meta,
        headers: [
          "Date",
          "SKU",
          "Product",
          "Qty",
          "Unit",
          "Resolution",
          "Reason",
        ],
        rows: damagedReport.records.map((r) => [
          r.date,
          r.sku,
          r.productName,
          r.quantity,
          r.unit,
          r.resolution,
          r.reason,
        ]),
      });
    } else if (view === "daily_summary") {
      csv = buildReportCsv({
        ...meta,
        headers: ["Metric", "Amount"],
        rows: [
          [
            "Opening Cash",
            formatExportMoney(dailySummary.openingCashPaise, hideAmounts),
          ],
          [
            "Cash Sales (net of change)",
            formatExportMoney(dailySummary.cashSalesPaise, hideAmounts),
          ],
          [
            "Customer Collections (Cash)",
            formatExportMoney(
              dailySummary.customerCollectionsCashPaise,
              hideAmounts,
            ),
          ],
          [
            "Supplier Payments (Cash)",
            formatExportMoney(
              dailySummary.supplierPaymentsCashPaise,
              hideAmounts,
            ),
          ],
          [
            "Carrier Payments (Cash)",
            formatExportMoney(
              dailySummary.carrierPaymentsCashPaise,
              hideAmounts,
            ),
          ],
          [
            "Refunds (Cash)",
            formatExportMoney(dailySummary.refundsCashPaise, hideAmounts),
          ],
          [
            "Recorded Cash Expenses",
            formatExportMoney(
              dailySummary.recordedCashExpensesPaise,
              hideAmounts,
            ),
          ],
          [
            "Expected Closing Cash",
            formatExportMoney(
              dailySummary.expectedClosingCashPaise,
              hideAmounts,
            ),
          ],
          [
            "UPI Sales (Separate)",
            formatExportMoney(dailySummary.upiSalesPaise, hideAmounts),
          ],
          [
            "Credit Sales Issued",
            formatExportMoney(dailySummary.creditSalesPaise, hideAmounts),
          ],
        ],
      });
    } else if (view === "sales") {
      csv = buildReportCsv({
        ...meta,
        headers: ["Date", "Invoice & Customer", "Details", "Net Amount"],
        rows: summary.salesDrilldown.map((r) => [
          r.date,
          r.title,
          r.subtitle,
          formatExportMoney(r.amountPaise, hideAmounts),
        ]),
        totalRow: [
          "TOTAL",
          `${summary.totalBills} invoices`,
          "",
          formatExportMoney(summary.netSalesPaise, hideAmounts),
        ],
      });
    } else if (view === "purchases") {
      csv = buildReportCsv({
        ...meta,
        headers: ["Supplier", "Bills", "Payable", "Paid", "As-of Due"],
        rows: summary.supplierPurchases.map((s) => [
          s.supplierName,
          s.billCount,
          formatExportMoney(s.supplierPayablePaise, hideAmounts),
          formatExportMoney(s.paidPaise, hideAmounts),
          formatExportMoney(s.outstandingAsOfPaise, hideAmounts),
        ]),
        totalRow: [
          "TOTAL",
          "",
          formatExportMoney(summary.grossPurchasesPaise, hideAmounts),
          formatExportMoney(summary.supplierPaidInPeriodPaise, hideAmounts),
          formatExportMoney(summary.supplierPayablesAsOfPaise, hideAmounts),
        ],
      });
    } else if (view === "profit") {
      csv = buildReportCsv({
        ...meta,
        headers: ["Product", "Net Sales", "COGS", "Gross Profit", "Margin %"],
        rows: summary.productPerformance.map((p) => [
          p.name,
          formatExportMoney(p.netSalesPaise, hideAmounts),
          p.hasMissingCost && p.grossProfitPaise === null
            ? "Missing"
            : formatExportMoney(p.cogsPaise, hideAmounts),
          p.grossProfitPaise === null
            ? "N/A"
            : formatExportMoney(p.grossProfitPaise, hideAmounts),
          p.marginPct === null ? "N/A" : `${p.marginPct}%`,
        ]),
        totalRow: [
          "TOTAL (Costed)",
          formatExportMoney(summary.costedNetSalesPaise, hideAmounts),
          formatExportMoney(summary.cogsPaise, hideAmounts),
          formatExportMoney(summary.grossProfitPaise, hideAmounts),
          summary.grossMarginPct === null
            ? "N/A"
            : `${summary.grossMarginPct}%`,
        ],
      });
    } else {
      csv = buildReportCsv({
        ...meta,
        headers: ["Metric", "Value"],
        rows: [
          [
            "Net Sales (Period)",
            formatExportMoney(summary.netSalesPaise, hideAmounts),
          ],
          [
            "Net Purchases (Period)",
            role === "owner"
              ? formatExportMoney(summary.netPurchasesPaise, hideAmounts)
              : "Owner only",
          ],
          [
            "Gross Profit (Period)",
            role === "owner"
              ? formatExportMoney(summary.grossProfitPaise, hideAmounts)
              : "Owner only",
          ],
          [
            "Receivables (As-of)",
            role === "owner"
              ? formatExportMoney(
                  summary.outstandingReceivablesAsOfPaise,
                  hideAmounts,
                )
              : "Owner only",
          ],
          [
            "Supplier Payables (As-of)",
            role === "owner"
              ? formatExportMoney(
                  summary.supplierPayablesAsOfPaise,
                  hideAmounts,
                )
              : "Owner only",
          ],
        ],
      });
    }

    const ok = downloadCsvFile(`aparts-${view}-${dateRange.endDate}.csv`, csv);
    setExportNotice(
      ok
        ? `Exported CSV (${VIEW_TITLES[view]}${hideAmounts ? ", masked" : ""}).`
        : "CSV download unavailable in this environment.",
    );
  };

  return (
    <div
      data-testid="reports-page"
      className="mx-auto flex w-full max-w-5xl flex-col gap-3 py-3 pb-24"
    >
      {/* Print-only Branding Header */}
      <div className="print-only-header">
        <div>
          <ApartsLogo width={120} />
          <p className="mt-1 text-[16px] font-bold">{VIEW_TITLES[view]}</p>
          <p className="text-[11px]">{periodLabel}</p>
        </div>
        <div className="text-right text-[10px]">
          <p className="font-bold uppercase">
            {dataset.isDemoData ? "DEMO REPORT" : "APARTS REPORT"}
          </p>
          <p>
            Generated:{" "}
            {new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}
          </p>
        </div>
      </div>

      {/* Compact Header with Date Selector, Privacy Toggle & Export */}
      <header className="no-print flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          {(view !== "home" || onBack) && (
            <button
              type="button"
              aria-label="Back"
              onClick={() => {
                setExportNotice(null);
                if (view !== "home") setView("home");
                else onBack?.();
              }}
              className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-md border border-edge-subtle bg-surface text-fg-primary hover:bg-surface-subtle"
            >
              <ArrowLeft size={20} strokeWidth={2} />
            </button>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="min-w-0 break-words text-[19px] font-bold leading-6 text-fg-primary sm:text-[20px]">
                {VIEW_TITLES[view]}
              </h1>
              {summary.isDemoData && (
                <StatusBadge variant="warning">DEMO</StatusBadge>
              )}
            </div>
            <p className="text-[11px] text-fg-secondary">{periodLabel}</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {!isRestrictedView && (
            <>
              <button
                type="button"
                aria-label="Export CSV"
                title="Export Excel-compatible CSV"
                data-testid="reports-export-csv"
                onClick={handleExportCsv}
                className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-lg border border-edge-default bg-surface text-fg-secondary hover:bg-surface-subtle"
              >
                <Download size={18} />
              </button>
              <button
                type="button"
                aria-label="Print or save PDF"
                title="Print / Save as PDF"
                data-testid="reports-print-button"
                onClick={printActiveReport}
                className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-lg border border-edge-default bg-surface text-fg-secondary hover:bg-surface-subtle"
              >
                <Printer size={18} />
              </button>
            </>
          )}

          <button
            type="button"
            aria-label={hideAmounts ? "Show amounts" : "Hide amounts"}
            aria-pressed={hideAmounts}
            data-testid="reports-privacy-toggle"
            onClick={() => {
              setHideAmounts(!hideAmounts);
              onPrivacyChange?.(!hideAmounts);
            }}
            className="ds-focus-ring inline-flex h-touch w-touch shrink-0 items-center justify-center rounded-lg border border-edge-default bg-surface text-fg-secondary hover:bg-surface-subtle"
          >
            {hideAmounts ? <Eye size={18} /> : <EyeOff size={18} />}
          </button>

          {view !== "daily_summary" && (
            <button
              type="button"
              data-testid="reports-date-button"
              onClick={() => setDateSheetOpen(true)}
              className="ds-focus-ring inline-flex min-h-touch items-center gap-1.5 rounded-lg border border-edge-default bg-surface px-2.5 text-[12px] font-semibold text-fg-primary hover:bg-surface-subtle"
            >
              <Calendar size={16} className="text-fg-brand" />
              <span className="hidden sm:inline">
                {DATE_PRESET_LABELS[dateRange.preset]}
              </span>
            </button>
          )}
        </div>
      </header>

      {exportNotice && (
        <p
          role="status"
          className="no-print rounded-lg border border-info-border bg-info-soft px-3 py-2 text-[12px] text-info-text"
        >
          {exportNotice}
        </p>
      )}

      {/* Active Report Screen */}
      {view === "home" && (
        <ReportsHome
          summary={summary}
          role={role}
          masked={hideAmounts}
          onOpenView={(next) => {
            setExportNotice(null);
            setView(next);
          }}
        />
      )}
      {view === "sales" && (
        <SalesReportView
          summary={summary}
          role={role}
          masked={hideAmounts}
          onDrilldown={(title, rows) => setDrilldown({ title, rows })}
        />
      )}
      {view === "purchases" && (
        <PurchaseReportView
          summary={summary}
          role={role}
          masked={hideAmounts}
          onDrilldown={(title, rows) => setDrilldown({ title, rows })}
        />
      )}
      {view === "profit" && (
        <ProfitAnalyticsView
          summary={summary}
          role={role}
          masked={hideAmounts}
        />
      )}
      {view === "collections" && (
        <CollectionsReportView
          summary={summary}
          role={role}
          masked={hideAmounts}
          onDrilldown={(title, rows) => setDrilldown({ title, rows })}
        />
      )}
      {view === "insights" && (
        <BusinessInsightsView
          summary={summary}
          role={role}
          masked={hideAmounts}
        />
      )}
      {view === "inventory" && (
        <InventoryReportView
          report={inventoryReport}
          role={role}
          masked={hideAmounts}
        />
      )}
      {view === "customer_outstanding" && (
        <CustomerOutstandingView
          report={customerOutstanding}
          role={role}
          masked={hideAmounts}
        />
      )}
      {view === "supplier_outstanding" && (
        <SupplierOutstandingView
          report={supplierOutstanding}
          role={role}
          masked={hideAmounts}
        />
      )}
      {view === "damaged_stock" && (
        <DamagedStockView
          report={damagedReport}
          role={role}
          masked={hideAmounts}
        />
      )}
      {view === "daily_summary" && (
        <DailyBusinessSummaryView
          summary={dailySummary}
          role={role}
          masked={hideAmounts}
          selectedDate={dailyDate}
          maxDate={dataset.referenceToday}
          onChangeDate={setDailyDate}
        />
      )}

      <DateRangeSheet
        open={dateSheetOpen}
        value={dateRange}
        referenceToday={dataset.referenceToday}
        onClose={() => setDateSheetOpen(false)}
        onApply={setDateRange}
      />

      <DrilldownDrawer
        open={drilldown !== null}
        title={drilldown?.title ?? ""}
        subtitle={formatDateRangeLabel(dateRange)}
        rows={drilldown?.rows ?? []}
        masked={hideAmounts}
        onClose={() => setDrilldown(null)}
      />
    </div>
  );
}
